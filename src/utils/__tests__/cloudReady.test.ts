import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const setDoc = vi.fn(async (..._args: unknown[]) => undefined);
let listener: ((snap: unknown) => void) | null = null;
vi.mock('../../firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (...path: unknown[]) => path,
  setDoc: (...args: unknown[]) => setDoc(...args),
  onSnapshot: (...args: unknown[]) => {
    listener = args.find((a) => typeof a === 'function') as typeof listener;
    return () => undefined;
  },
}));

const { buildKanjiCloudPayload, flushCloudStatePush, mergeUserStateWithRemote, scheduleCloudStatePush, subscribeCloudState } =
  await import('../cloudSync');
const { importLearnedKanji, isKanjiLearned, toggleKanjiLearned } = await import('../kanjiSession');
const { createDefaultState } = await import('../storage');
const { KANJI_LIST } = await import('../../data');
const { SHARED_VOCAB_LIST } = await import('../../data/sharedVocab');

const snapshot = (data: unknown, fromCache = false) => ({
  exists: () => data !== null,
  data: () => data,
  metadata: { hasPendingWrites: false, fromCache },
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-05-01T10:00:00Z'));
  setDoc.mockClear();
});
afterEach(() => vi.useRealTimers());

describe('Neues Gerät', () => {
  it('schreibt erst, wenn der Cloud-Stand da ist', async () => {
    const onReady = vi.fn();
    subscribeCloudState('u1', () => undefined, undefined, onReady);
    scheduleCloudStatePush('u1', createDefaultState());
    flushCloudStatePush('u1', createDefaultState());
    listener!(snapshot(null, true)); // offline, nichts im Zwischenspeicher
    await vi.advanceTimersByTimeAsync(5000);
    expect(setDoc).not.toHaveBeenCalled();
    expect(onReady).not.toHaveBeenCalled();

    listener!(snapshot(null)); // Server: neues Konto
    await vi.advanceTimersByTimeAsync(5000);
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(setDoc).toHaveBeenCalledTimes(1);
  });
});

describe('Gelernte Kanji', () => {
  it('behält ein Abwählen gegen den älteren Stand eines anderen Geräts', () => {
    const learned = toggleKanjiLearned(createDefaultState(), '水', true);
    vi.advanceTimersByTime(60_000);
    const removed = toggleKanjiLearned(learned, '水', false);
    const other = mergeUserStateWithRemote(learned, buildKanjiCloudPayload(removed));
    expect(isKanjiLearned(other.progress['水'])).toBe(false);
    expect(isKanjiLearned(importLearnedKanji(other, ['水']).progress['水'])).toBe(false);
    expect(isKanjiLearned(importLearnedKanji(other, ['山']).progress['山'])).toBe(true);
  });
});

it('übersetzt jedes Wort auf den Kanji-Karten wie in der gemeinsamen Vokabelliste', () => {
  const shared = new Map(SHARED_VOCAB_LIST.map((v) => [v.jp, v.de]));
  for (const w of KANJI_LIST.flatMap((k) => k.words)) expect(w.de).toBe(shared.get(w.jp) ?? w.de);
});
