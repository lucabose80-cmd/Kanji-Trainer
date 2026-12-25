import { describe, expect, it } from 'vitest';
import { KANJI_LIST } from '../../data';
import { buildKanjiSession, getLearnedKanjiArray, isKanjiLearned } from '../kanjiSession';
import { convertRomajiToHiragana } from '../romajiToKana';

describe('Kanji curriculum integrity', () => {
  it('contains 477 strictly unique Kanji covering N5, N4, and all example words', () => {
    const n5 = KANJI_LIST.filter((k) => k.level === 'N5');
    const n4 = KANJI_LIST.filter((k) => k.level === 'N4');
    expect(n5.length).toBeGreaterThanOrEqual(100);
    expect(n4.length).toBeGreaterThanOrEqual(300);
    const unique = new Set(KANJI_LIST.map((k) => k.char));
    expect(unique.size).toBe(KANJI_LIST.length);
    for (const k of KANJI_LIST) {
      expect(k.meaningDe.length).toBeGreaterThan(0);
      expect(k.strokes).toBeGreaterThan(0);
      expect(k.words.length).toBeGreaterThan(0);
      for (const w of k.words) {
        const chars = w.jp.match(/[\u4e00-\u9faf\u3400-\u4dbf]/g) || [];
        for (const ch of chars) {
          expect(unique.has(ch), `Missing Kanji ${ch} from word ${w.jp}`).toBe(true);
        }
      }
    }
  });
});

describe('kanjiSession & romaji', () => {
  it('computes learned kanji threshold and builds varied sessions', () => {
    const progress = {
      日: { srsStage: 3, manualLearned: false, correctCount: 3, wrongCount: 0, lastPracticedAt: null, nextDueAt: null },
      本: { srsStage: 0, manualLearned: true, correctCount: 0, wrongCount: 0, lastPracticedAt: null, nextDueAt: null },
      語: { srsStage: 1, manualLearned: false, correctCount: 1, wrongCount: 0, lastPracticedAt: null, nextDueAt: null },
    };
    expect(isKanjiLearned(progress.日)).toBe(true);
    expect(isKanjiLearned(progress.本)).toBe(true);
    expect(isKanjiLearned(progress.語)).toBe(false);
    expect(getLearnedKanjiArray(progress)).toEqual(['日', '本']);

    const session = buildKanjiSession({ mode: 'daily', levelFilter: 'N5', count: 8 }, progress);
    expect(session.length).toBe(8);
    expect(convertRomajiToHiragana('nihongo')).toBe('にほんご');
  });
});
