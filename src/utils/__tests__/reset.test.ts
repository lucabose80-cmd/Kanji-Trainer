import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UserState } from '../../types/kanji';

const setDoc = vi.fn(async (..._args: unknown[]) => undefined);
let listener: (snap: unknown) => void = () => undefined;
vi.mock('../../firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (...path: unknown[]) => path,
  setDoc: (...args: unknown[]) => setDoc(...args),
  onSnapshot: (...args: unknown[]) => {
    listener = args.find((a) => typeof a === 'function') as typeof listener;
    return () => undefined;
  },
}));

const { buildKanjiCloudPayload, mergeOtherAppState, mergeUserStateWithRemote, scheduleCloudStatePush, subscribeCloudState } =
  await import('../cloudSync');
const { recordKanjiResult } = await import('../kanjiSession');
const { recordVocabUnassistedExposure } = await import('../vocabSync');
const { createDefaultState, resetUserState, restoreBackup } = await import('../storage');

const KEY = '水';
const cloud = (state: UserState) => JSON.parse(JSON.stringify(buildKanjiCloudPayload(state))) as Partial<UserState>;
const snapshot = (data: unknown, fromCache = false) => ({
  exists: () => data !== null,
  data: () => data,
  metadata: { hasPendingWrites: false, fromCache },
});

/** Übt eine Aufgabe und liest das Wort 駅 einmal. */
function practise(state: UserState): UserState {
  vi.advanceTimersByTime(60_000);
  const next = recordKanjiResult(state, KEY, true);
  return { ...next, vocabKnowledge: recordVocabUnassistedExposure(next.vocabKnowledge, ['駅']) };
}

function reset(state: UserState): UserState {
  vi.advanceTimersByTime(60_000);
  return resetUserState(state);
}

function expectEmpty(state: UserState) {
  expect(state).toMatchObject({
    progress: {}, vocabKnowledge: {}, seenIntroIds: [], history: {}, streakDays: 0, totalAnswered: 0, totalCorrect: 0,
  });
  expect(Object.keys(state.progress)).toEqual([]);
  expect(Object.keys(state.vocabKnowledge)).toEqual([]);
  expect(state.todayStats.answered).toBe(0);
}

let old: UserState;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-05-01T10:00:00Z'));
  setDoc.mockClear();
  old = practise({
    ...createDefaultState(),
    seenIntroIds: [KEY],
    passedChecks: ['N5'],
    settings: { ...createDefaultState().settings, dailyGoal: 20 },
  });
});
afterEach(() => vi.useRealTimers());

describe('Zurücksetzen', () => {
  it('löscht den Fortschritt und behält die Einstellungen', () => {
    const fresh = reset(old);
    expectEmpty(fresh);
    expect(fresh.settings.dailyGoal).toBe(20);
  });

  it('kommt auf keinem Gerät aus einem älteren Stand zurück', () => {
    const fresh = reset(old);
    expectEmpty(mergeUserStateWithRemote(fresh, cloud(old)));
    const other = mergeUserStateWithRemote(old, cloud(fresh));
    expectEmpty(other);
    expect(other.passedChecks).toEqual([]);
    const learnedAgain = practise(fresh);
    const merged = mergeUserStateWithRemote(old, cloud(learnedAgain));
    expect(merged.progress).toEqual(learnedAgain.progress);
    expect(merged.vocabKnowledge['駅'].exposures).toBe(1);
  });

  it('gilt auch, wenn die andere App zurückgesetzt wurde', () => {
    const resetAt = reset(old).resetAt;
    const here = mergeOtherAppState(old, { vocabKnowledge: {}, resetAt });
    expectEmpty(here);
    expect(here.resetAt).toBe(resetAt);
    expect(mergeOtherAppState(here, { vocabKnowledge: {}, resetAt })).toBe(here);
    // Die andere App war seitdem nicht offen und führt noch die alten Wörter.
    expect(mergeOtherAppState(here, { vocabKnowledge: old.vocabKnowledge })).toBe(here);
  });

  it('ersetzt den Stand in der Cloud und schreibt nie einen veralteten', async () => {
    let state = old;
    subscribeCloudState('u1', (remote) => { state = mergeUserStateWithRemote(state, remote); });
    scheduleCloudStatePush('u1', state);
    listener(snapshot(cloud(old), true));
    await vi.advanceTimersByTimeAsync(5000);
    expect(setDoc).not.toHaveBeenCalled();

    listener(snapshot(cloud(old)));
    await vi.advanceTimersByTimeAsync(5000);
    setDoc.mockClear();
    state = reset(state);
    scheduleCloudStatePush('u1', state);
    await vi.advanceTimersByTimeAsync(5000);
    expect(setDoc).toHaveBeenCalledTimes(1);
    expect(setDoc.mock.calls[0]).toHaveLength(2); // ohne merge

    listener(snapshot(setDoc.mock.calls[0][1]));
    state = practise(state);
    scheduleCloudStatePush('u1', state);
    await vi.advanceTimersByTimeAsync(5000);
    expect(setDoc.mock.calls[1][2]).toEqual({ merge: true });
  });

  it('lässt sich mit einem Backup rückgängig machen', () => {
    const fresh = reset(old);
    const restored = restoreBackup(fresh, old);
    const synced = mergeUserStateWithRemote(restored, cloud(fresh));
    expect(synced.progress).toEqual(old.progress);
    expect(synced.vocabKnowledge).toEqual(old.vocabKnowledge);
  });
});
