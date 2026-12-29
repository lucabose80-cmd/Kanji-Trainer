import { describe, expect, it, vi } from 'vitest';
import { KANJI_LIST } from '../../data';
import { SHARED_VOCAB_LIST } from '../../data/sharedVocab';
import { KanjiProgress, VocabProgress } from '../../types/kanji';

vi.mock('../../firebase', () => ({ db: {} }));

const { examReadiness, parseGrammarAppReadiness } = await import('../examReadiness');

const learned: KanjiProgress = { srsStage: 3, manualLearned: false, correctCount: 3, wrongCount: 0, lastPracticedAt: null, nextDueAt: null };
const known: VocabProgress = { exposures: 3, lookups: 0, known: true, lastSeenAt: null };
const N5_DONE = {
  progress: Object.fromEntries(KANJI_LIST.filter((k) => k.level === 'N5').map((k) => [k.char, learned])),
  vocabKnowledge: Object.fromEntries(SHARED_VOCAB_LIST.filter((v) => v.level === 'N5').map((v) => [v.jp, known])),
};
const full = { grammar: 1, reading: 1, listening: 1 };
const none = { grammar: 0, reading: 0, listening: 0 };

describe('exam readiness', () => {
  it('uses as many kanji as the list in the Bunpou-Trainer', () => {
    expect(['N5', 'N4'].map((l) => KANJI_LIST.filter((k) => k.level === l).length)).toEqual([133, 166]);
  });

  it('adds the progress of both apps', () => {
    expect(examReadiness('N5', { progress: {}, vocabKnowledge: {} }, null).percent).toBe(0);
    expect(examReadiness('N5', N5_DONE, null).percent).toBe(33);
    expect(examReadiness('N5', N5_DONE, { N5: full, N4: none }).percent).toBe(100);
  });

  it('counts N5 towards N4', () => {
    const n4 = examReadiness('N4', N5_DONE, { N5: full, N4: none });
    expect(n4.kanji).toEqual({ done: 133, total: 299 });
    expect(n4.percent).toBeGreaterThan(0);
    expect(n4.percent).toBeLessThan(33);
  });

  it('ignores a backup without or with broken readiness', () => {
    expect(parseGrammarAppReadiness(undefined)).toBeNull();
    expect(parseGrammarAppReadiness({ N5: full })).toBeNull();
    expect(parseGrammarAppReadiness({ N5: { grammar: 7, reading: 'x' }, N4: full })).toEqual({
      N5: { grammar: 1, reading: 0, listening: 0 },
      N4: full,
    });
  });
});
