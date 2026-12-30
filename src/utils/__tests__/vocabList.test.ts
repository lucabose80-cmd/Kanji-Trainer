import { describe, expect, it, vi } from 'vitest';
import { SHARED_VOCAB_LIST } from '../../data/sharedVocab';

vi.mock('../../firebase', () => ({ db: {} }));

const { extractKnownAndLearningLists, KANJI_VOCAB_LIST, mergeRemoteKnownVocab, mergeVocabKnowledge, recordVocabLookup, setVocabKnownManual } =
  await import('../vocabSync');

/** Identical in Bunpou-Trainer's vocabList.test.ts. Change a word in both apps, then both values here and there. */
const SHARED_COUNT = 2036;
const SHARED_FINGERPRINT = 'b9c3cbc0';

function fingerprint(rows: string[]): string {
  let hash = 0x811c9dc5;
  for (const ch of [...rows].sort().join('\n')) hash = Math.imul(hash ^ ch.codePointAt(0)!, 0x01000193);
  return (hash >>> 0).toString(16);
}

describe('vocabulary shared by Kanji-Trainer and Bunpou-Trainer', () => {
  it('has the same words in both apps', () => {
    const list = SHARED_VOCAB_LIST;
    expect(new Set(list.map((v) => v.jp)).size).toBe(SHARED_COUNT);
    expect(list).toHaveLength(SHARED_COUNT);
    expect(fingerprint(list.map((v) => `${v.jp}|${v.reading}|${v.level}`))).toBe(SHARED_FINGERPRINT);
    // A new example word on a kanji card has to be added to the shared list as well.
    expect(KANJI_VOCAB_LIST).toHaveLength(SHARED_COUNT);
  });

  it('lets the later action win, also when a word is forgotten again', () => {
    vi.useFakeTimers({ now: new Date('2026-01-01T10:00:00Z') });
    const other = setVocabKnownManual({}, '水', true);
    vi.setSystemTime(new Date('2026-01-01T11:00:00Z'));
    const own = recordVocabLookup(other, '水');
    vi.useRealTimers();

    expect(mergeVocabKnowledge(own, other)).toBe(own);
    // The other app may still hold the word in its list; that must not make it known here again.
    expect(mergeRemoteKnownVocab(own, { known: ['水'], learning: [], updatedAt: '2026-01-01T12:00:00Z' })).toBe(own);
    const synced = mergeVocabKnowledge(other, own);
    expect(extractKnownAndLearningLists(synced)).toEqual({ known: [], learning: ['水'] });
    expect(mergeVocabKnowledge(synced, own)).toBe(synced);
  });

  it('ends in the same state from both sides when timestamps are equal or missing', () => {
    const entry = (exposures: number, known: boolean, lastSeenAt: string | null) => ({ exposures, lookups: 0, known, lastSeenAt });
    const a = { 水: entry(1, false, null), 本: entry(2, false, '2026-01-01T00:00:00Z') };
    const b = { 水: entry(3, true, null), 本: entry(1, false, '2026-01-01T00:00:00Z'), 山: entry(1, false, null) };
    expect(mergeVocabKnowledge(a, b)).toEqual(mergeVocabKnowledge(b, a));
  });
});
