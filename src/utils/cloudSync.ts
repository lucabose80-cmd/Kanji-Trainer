import { doc, onSnapshot, setDoc, Unsubscribe } from 'firebase/firestore';
import { db } from '../firebase';
import { normalizeRollover } from './storage';
import {
  HistoryDayStats,
  JlptLevel,
  KanjiProgress,
  ReadingPassageProgress,
  UserState,
  VocabProgress,
} from '../types/kanji';

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'offline';

let cloudTimer: ReturnType<typeof setTimeout> | null = null;
let pendingPayload: { uid: string; state: UserState } | null = null;
/** Erst nach dem ersten Stand aus der Cloud schreiben: Ein leeres neues Gerät würde ihn sonst überschreiben. */
let readyUid: string | null = null;

function trimHistory(
  history: Record<string, HistoryDayStats>,
  maxDays = 30,
): Record<string, HistoryDayStats> {
  const keys = Object.keys(history).sort();
  if (keys.length <= maxDays) return history;
  const trimmed: Record<string, HistoryDayStats> = {};
  for (const k of keys.slice(-maxDays)) {
    trimmed[k] = history[k];
  }
  return trimmed;
}

export function buildKanjiCloudPayload(state: UserState) {
  return {
    version: state.version,
    progress: state.progress ?? {},
    vocabKnowledge: state.vocabKnowledge ?? {},
    seenIntroIds: state.seenIntroIds ?? [],
    streakDays: state.streakDays ?? 0,
    lastActiveDate: state.lastActiveDate ?? null,
    todayStats: state.todayStats,
    history: trimHistory(state.history ?? {}),
    totalAnswered: state.totalAnswered ?? 0,
    totalCorrect: state.totalCorrect ?? 0,
    passedChecks: state.passedChecks ?? [],
    readingProgress: state.readingProgress ?? {},
    settings: state.settings,
    updatedAt: state.updatedAt ?? new Date().toISOString(),
  };
}

/** Der jüngere Stand zählt, damit eine abgelaufene Streak nicht aus der Cloud zurückkommt. */
export function mergeStreak(
  a: { streakDays: number; lastActiveDate: string | null },
  b: { streakDays: number; lastActiveDate: string | null },
): { streakDays: number; lastActiveDate: string | null } {
  const aDate = a.lastActiveDate ?? '';
  const bDate = b.lastActiveDate ?? '';
  if (aDate === bDate) {
    return { streakDays: Math.max(a.streakDays, b.streakDays), lastActiveDate: a.lastActiveDate };
  }
  const [older, newer] = aDate < bDate ? [a, b] : [b, a];
  const isNextDay =
    !!older.lastActiveDate &&
    !!newer.lastActiveDate &&
    Date.parse(newer.lastActiveDate) - Date.parse(older.lastActiveDate) === 86_400_000;
  return {
    streakDays: isNextDay ? Math.max(newer.streakDays, older.streakDays + 1) : newer.streakDays,
    lastActiveDate: newer.lastActiveDate,
  };
}

export function mergeUserStateWithRemote(
  localState: UserState,
  remote: Partial<UserState>,
): UserState {
  const local = normalizeRollover(localState);
  const mergedProgress: Record<string, KanjiProgress> = { ...local.progress };
  if (remote.progress && typeof remote.progress === 'object') {
    for (const [char, r] of Object.entries(remote.progress)) {
      const l = mergedProgress[char];
      if (!l) {
        mergedProgress[char] = r;
        continue;
      }
      const lTime = l.lastPracticedAt ?? '';
      const rTime = r.lastPracticedAt ?? '';
      const lTotal = (l.correctCount ?? 0) + (l.wrongCount ?? 0);
      const rTotal = (r.correctCount ?? 0) + (r.wrongCount ?? 0);
      if (rTime > lTime || (rTime === lTime && rTotal > lTotal)) {
        mergedProgress[char] = r;
      } else if (!lTime && !rTime) {
        mergedProgress[char] = {
          ...l,
          manualLearned: Boolean(l.manualLearned || r.manualLearned),
          srsStage: Math.max(l.srsStage ?? 0, r.srsStage ?? 0),
        };
      }
    }
  }

  const mergedVocab: Record<string, VocabProgress> = { ...local.vocabKnowledge };
  if (remote.vocabKnowledge && typeof remote.vocabKnowledge === 'object') {
    for (const [id, r] of Object.entries(remote.vocabKnowledge)) {
      const l = mergedVocab[id];
      if (!l) {
        mergedVocab[id] = r;
        continue;
      }
      const lTime = l.lastSeenAt ?? '';
      const rTime = r.lastSeenAt ?? '';
      mergedVocab[id] = {
        exposures: Math.max(l.exposures ?? 0, r.exposures ?? 0),
        lookups: Math.max(l.lookups ?? 0, r.lookups ?? 0),
        known: Boolean(l.known || r.known),
        lastSeenAt: rTime > lTime ? r.lastSeenAt : l.lastSeenAt,
      };
    }
  }

  const mergedHistory: Record<string, HistoryDayStats> = { ...(local.history ?? {}) };
  if (remote.history && typeof remote.history === 'object') {
    for (const [date, r] of Object.entries(remote.history)) {
      const l = mergedHistory[date];
      mergedHistory[date] = {
        answered: Math.max(l?.answered ?? 0, r?.answered ?? 0),
        correct: Math.max(l?.correct ?? 0, r?.correct ?? 0),
      };
    }
  }

  const mergedReading: Record<string, ReadingPassageProgress> = {
    ...(local.readingProgress ?? {}),
  };
  if (remote.readingProgress && typeof remote.readingProgress === 'object') {
    for (const [id, r] of Object.entries(remote.readingProgress)) {
      const l = mergedReading[id];
      if (!l || (r.bestScore ?? 0) > (l.bestScore ?? 0)) {
        mergedReading[id] = {
          bestScore: Math.max(l?.bestScore ?? 0, r.bestScore ?? 0),
          total: Math.max(l?.total ?? 0, r.total ?? 0),
          passed: Boolean(l?.passed || r.passed),
          completedAt:
            (r.completedAt ?? '') > (l?.completedAt ?? '')
              ? r.completedAt
              : l?.completedAt ?? r.completedAt,
        };
      } else {
        mergedReading[id] = {
          ...l,
          passed: Boolean(l.passed || r.passed),
        };
      }
    }
  }

  const sameToday = remote.todayStats?.date === local.todayStats.date;
  const mergedToday = sameToday
    ? {
        date: local.todayStats.date,
        answered: Math.max(local.todayStats.answered, remote.todayStats?.answered ?? 0),
        correct: Math.max(local.todayStats.correct, remote.todayStats?.correct ?? 0),
      }
    : local.todayStats;

  const seenSet = new Set<string>([
    ...(local.seenIntroIds ?? []),
    ...(Array.isArray(remote.seenIntroIds) ? remote.seenIntroIds : []),
  ]);

  const passedSet = new Set<JlptLevel>([
    ...(local.passedChecks ?? []),
    ...(Array.isArray(remote.passedChecks)
      ? remote.passedChecks.filter((l): l is JlptLevel => l === 'N5' || l === 'N4')
      : []),
  ]);

  const localUpdated = local.updatedAt ?? '';
  const remoteUpdated = typeof remote.updatedAt === 'string' ? remote.updatedAt : '';
  const remoteIsNewer = remoteUpdated > localUpdated;

  return normalizeRollover({
    ...local,
    progress: mergedProgress,
    vocabKnowledge: mergedVocab,
    seenIntroIds: Array.from(seenSet),
    ...mergeStreak(
      { streakDays: local.streakDays ?? 0, lastActiveDate: local.lastActiveDate ?? null },
      { streakDays: remote.streakDays ?? 0, lastActiveDate: remote.lastActiveDate ?? null },
    ),
    todayStats: mergedToday,
    history: trimHistory(mergedHistory),
    totalAnswered: Math.max(local.totalAnswered ?? 0, remote.totalAnswered ?? 0),
    totalCorrect: Math.max(local.totalCorrect ?? 0, remote.totalCorrect ?? 0),
    passedChecks: Array.from(passedSet),
    readingProgress: mergedReading,
    settings:
      remoteIsNewer && remote.settings
        ? { ...local.settings, ...remote.settings }
        : local.settings,
    updatedAt: remoteIsNewer ? remoteUpdated : local.updatedAt,
  });
}

export function subscribeCloudState(
  uid: string,
  onRemote: (remote: Partial<UserState>) => void,
  onStatus?: (status: CloudSyncStatus) => void,
  onReady?: () => void,
): Unsubscribe {
  readyUid = null;
  const ref = doc(db, 'users', uid, 'apps', 'kanji-trainer');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists() && snap.metadata.fromCache) {
        onStatus?.('offline');
        return;
      }
      onStatus?.('synced');
      if (snap.exists()) {
        onRemote(snap.data() as Partial<UserState>);
      }
      if (readyUid !== uid) {
        readyUid = uid;
        onReady?.();
        if (pendingPayload?.uid === uid) scheduleCloudStatePush(uid, pendingPayload.state, onStatus);
      }
    },
    (err) => {
      console.warn('Cloud sync listener paused/offline:', err);
      onStatus?.('offline');
    },
  );
}

async function pushNow(
  uid: string,
  state: UserState,
  onStatus?: (status: CloudSyncStatus) => void,
): Promise<void> {
  try {
    onStatus?.('syncing');
    await setDoc(
      doc(db, 'users', uid, 'apps', 'kanji-trainer'),
      buildKanjiCloudPayload(state),
      { merge: true },
    );
    onStatus?.('synced');
  } catch (err) {
    console.warn('Cloud sync push deferred/offline:', err);
    onStatus?.('offline');
  }
}

export function scheduleCloudStatePush(
  uid: string | null,
  state: UserState,
  onStatus?: (status: CloudSyncStatus) => void,
): void {
  if (!uid) {
    onStatus?.('local');
    return;
  }
  pendingPayload = { uid, state };
  if (cloudTimer) clearTimeout(cloudTimer);
  onStatus?.('syncing');
  if (readyUid !== uid) return;
  cloudTimer = setTimeout(() => {
    const job = pendingPayload;
    pendingPayload = null;
    cloudTimer = null;
    if (job) {
      void pushNow(job.uid, job.state, onStatus);
    }
  }, 900);
}

export function flushCloudStatePush(
  uid: string | null,
  state: UserState,
  onStatus?: (status: CloudSyncStatus) => void,
): void {
  if (!uid || readyUid !== uid) return;
  if (cloudTimer) {
    clearTimeout(cloudTimer);
    cloudTimer = null;
  }
  pendingPayload = null;
  void pushNow(uid, state, onStatus);
}
