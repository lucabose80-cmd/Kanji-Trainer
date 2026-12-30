import { doc, onSnapshot, setDoc, Unsubscribe } from 'firebase/firestore';
import { db } from '../firebase';
import { normalizeRollover } from './storage';
import {
  HistoryDayStats,
  JlptLevel,
  KanjiProgress,
  ReadingPassageProgress,
  UserState,
} from '../types/kanji';
import { dropVocabBefore } from './sharedVocabCount';
import { mergeVocabKnowledge, OtherAppState } from './vocabSync';

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'offline';

let cloudTimer: ReturnType<typeof setTimeout> | null = null;
let pendingPayload: { uid: string; state: UserState } | null = null;
/**
 * Nur beschreiben, solange der Stand vom Server aktuell ist. Vorher würde ein leeres neues Gerät ihn überschreiben
 * oder ein lange nicht geöffnetes Gerät gelöschten Fortschritt zurückbringen.
 */
let readyUid: string | null = null;
/** Letztes Zurücksetzen, das der Stand in der Cloud schon kennt. */
let cloudResetAt = '';

/** JSON mit sortierten Schlüsseln, weil Firestore die Reihenfolge nicht erhält. */
function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    const rec = v as Record<string, unknown>;
    return Object.fromEntries(Object.keys(rec).sort().map((k) => [k, rec[k]]));
  }) ?? '';
}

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
    // Nur mitschicken, wenn gesetzt: Ein Gerät, das nichts vom Zurücksetzen weiß, soll es nicht aufheben.
    ...(state.resetAt ? { resetAt: state.resetAt } : {}),
  };
}

/** Entfernt Fortschritt, der vor einem Zurücksetzen auf einem anderen Gerät oder in der anderen App entstanden ist. */
function dropProgressBefore<T extends Partial<UserState>>(state: T, resetAt: string): T {
  const keepNewer = <E>(entries: Record<string, E> | undefined, getTime: (e: E) => string | null | undefined) =>
    Object.fromEntries(Object.entries(entries ?? {}).filter(([, e]) => (getTime(e) ?? '') > resetAt));
  return {
    ...state,
    vocabKnowledge: dropVocabBefore(state.vocabKnowledge ?? {}, resetAt),
    progress: keepNewer(state.progress, (e) => e.lastPracticedAt),
    readingProgress: keepNewer(state.readingProgress, (e) => e.completedAt),
    seenIntroIds: [],
    passedChecks: [],
    history: {},
    streakDays: 0,
    lastActiveDate: null,
    totalAnswered: 0,
    totalCorrect: 0,
    todayStats: state.todayStats ? { ...state.todayStats, answered: 0, correct: 0 } : undefined,
    resetAt,
  };
}

/** Kennt nur eine Seite das letzte Zurücksetzen, verliert die andere zuerst ihren älteren Fortschritt. */
function alignResets(
  local: UserState,
  remote: Partial<UserState>,
): [UserState, Partial<UserState>] {
  const localReset = local.resetAt ?? '';
  const remoteReset = remote.resetAt ?? '';
  if (remoteReset > localReset) return [dropProgressBefore(local, remoteReset), remote];
  if (localReset > remoteReset) return [local, dropProgressBefore(remote, localReset)];
  return [local, remote];
}

/** Übernimmt Vokabeln und Zurücksetzen aus der anderen App. Ohne Änderung kommt dasselbe Objekt zurück. */
export function mergeOtherAppState(localState: UserState, remoteState: OtherAppState): UserState {
  const [local, remote] = alignResets(localState, remoteState);
  const vocabKnowledge = mergeVocabKnowledge(local.vocabKnowledge, remote.vocabKnowledge ?? {});
  return vocabKnowledge === local.vocabKnowledge ? local : { ...local, vocabKnowledge };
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
  remoteState: Partial<UserState>,
): UserState {
  const [local, remote] = alignResets(normalizeRollover(localState), remoteState);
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

  const mergedVocab =
    remote.vocabKnowledge && typeof remote.vocabKnowledge === 'object'
      ? mergeVocabKnowledge(local.vocabKnowledge, remote.vocabKnowledge)
      : local.vocabKnowledge;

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

  const merged = normalizeRollover({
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
  // Unverändert: dasselbe Objekt zurückgeben, sonst löst jeder Abgleich einen neuen Upload aus.
  return stableStringify(merged) === stableStringify(localState) ? localState : merged;
}

export function subscribeCloudState(
  uid: string,
  onRemote: (remote: Partial<UserState>) => void,
  onStatus?: (status: CloudSyncStatus) => void,
  onReady?: () => void,
): Unsubscribe {
  readyUid = null;
  cloudResetAt = '';
  const ref = doc(db, 'users', uid, 'apps', 'kanji-trainer');
  return onSnapshot(
    ref,
    { includeMetadataChanges: true },
    (snap) => {
      const remote = snap.exists() ? (snap.data() as Partial<UserState>) : null;
      if (snap.metadata.fromCache) {
        readyUid = null;
        onStatus?.(navigator.onLine === false ? 'offline' : 'syncing');
        if (remote) onRemote(remote);
        return;
      }
      if (!snap.metadata.hasPendingWrites) onStatus?.('synced');
      cloudResetAt = remote?.resetAt ?? '';
      if (remote) {
        onRemote(remote);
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
    const ref = doc(db, 'users', uid, 'apps', 'kanji-trainer');
    const payload = buildKanjiCloudPayload(state);
    // Nach dem Zurücksetzen muss der alte Stand ersetzt statt ergänzt werden.
    if ((state.resetAt ?? '') > cloudResetAt) await setDoc(ref, payload);
    else await setDoc(ref, payload, { merge: true });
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
    cloudTimer = null;
    // Inzwischen offline: bleibt vorgemerkt, bis der Server wieder antwortet.
    if (readyUid !== uid) return;
    const job = pendingPayload;
    pendingPayload = null;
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
