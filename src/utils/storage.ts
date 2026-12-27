import { UserState } from '../types/kanji';
import { getShiftedDate, loadDailyResetHour } from './resetHour';

export const STORAGE_KEY = 'kanji_trainer_state_v1';

function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(
  date: Date = new Date(),
  resetHour: number = loadDailyResetHour(),
): string {
  return formatLocalDate(getShiftedDate(date, resetHour));
}

export function getYesterdayKey(resetHour: number = loadDailyResetHour()): string {
  const d = getShiftedDate(new Date(), resetHour);
  d.setDate(d.getDate() - 1);
  return formatLocalDate(d);
}

export function createDefaultState(): UserState {
  return {
    version: 1,
    progress: {},
    vocabKnowledge: {},
    seenIntroIds: [],
    streakDays: 0,
    lastActiveDate: null,
    todayStats: { date: getTodayKey(), answered: 0, correct: 0 },
    history: {},
    totalAnswered: 0,
    totalCorrect: 0,
    passedChecks: [],
    readingProgress: {},
    lastSyncedAt: null,
    updatedAt: new Date().toISOString(),
    settings: {
      romajiConverterEnabled: true,
      vocabHelpMode: 'dynamic',
      dailyGoal: 10,
      levelFilter: 'all',
      colorScheme: 'system',
      ttsSpeed: 'normal',
      autoSpeak: true,
      hapticsEnabled: true,
    },
  };
}

function sanitizeSettings(
  defaults: UserState['settings'],
  incoming?: Partial<UserState['settings']>,
): UserState['settings'] {
  return {
    ...defaults,
    ...(incoming ?? {}),
    ttsSpeed: incoming?.ttsSpeed === 'slow' || incoming?.ttsSpeed === 'normal' ? incoming.ttsSpeed : 'normal',
    autoSpeak: typeof incoming?.autoSpeak === 'boolean' ? incoming.autoSpeak : true,
    hapticsEnabled: typeof incoming?.hapticsEnabled === 'boolean' ? incoming.hapticsEnabled : true,
  };
}

export function normalizeRollover(state: UserState): UserState {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const nextToday =
    state.todayStats?.date === today
      ? state.todayStats
      : { date: today, answered: 0, correct: 0 };
  let nextStreak = state.streakDays ?? 0;
  if (state.lastActiveDate && state.lastActiveDate !== today && state.lastActiveDate !== yesterday) {
    nextStreak = 0;
  }
  if (nextToday === state.todayStats && nextStreak === state.streakDays) return state;
  return { ...state, todayStats: nextToday, streakDays: nextStreak };
}

export function loadUserState(): UserState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<UserState>;
    const defaults = createDefaultState();
    return normalizeRollover({
      ...defaults,
      ...parsed,
      progress: parsed.progress ?? {},
      vocabKnowledge: parsed.vocabKnowledge ?? {},
      seenIntroIds: Array.isArray(parsed.seenIntroIds) ? parsed.seenIntroIds : [],
      history: parsed.history && typeof parsed.history === 'object' ? parsed.history : {},
      passedChecks: Array.isArray(parsed.passedChecks) ? parsed.passedChecks : [],
      readingProgress: parsed.readingProgress && typeof parsed.readingProgress === 'object' ? parsed.readingProgress : {},
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : defaults.updatedAt,
      todayStats: parsed.todayStats ?? defaults.todayStats,
      settings: sanitizeSettings(defaults.settings, parsed.settings),
    });
  } catch {
    return createDefaultState();
  }
}

export function saveUserState(state: UserState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function exportUserStateJson(state: UserState): string {
  return JSON.stringify(state, null, 2);
}

export function importUserStateJson(json: string): UserState {
  const parsed = JSON.parse(json) as Partial<UserState>;
  if (!parsed || typeof parsed !== 'object' || typeof parsed.progress !== 'object') {
    throw new Error('Ungültige Backup-Datei.');
  }
  const defaults = createDefaultState();
  return normalizeRollover({
    ...defaults,
    ...parsed,
    history: parsed.history && typeof parsed.history === 'object' ? parsed.history : {},
    passedChecks: Array.isArray(parsed.passedChecks) ? parsed.passedChecks : [],
    readingProgress: parsed.readingProgress && typeof parsed.readingProgress === 'object' ? parsed.readingProgress : {},
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : defaults.updatedAt,
    seenIntroIds: Array.isArray(parsed.seenIntroIds) ? parsed.seenIntroIds : [],
    settings: sanitizeSettings(defaults.settings, parsed.settings),
  });
}

export function resetUserState(): UserState {
  const fresh = createDefaultState();
  saveUserState(fresh);
  return fresh;
}
