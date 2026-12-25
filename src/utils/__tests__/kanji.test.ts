import { describe, expect, it } from 'vitest';
import { KANJI_LIST } from '../../data';
import { buildKanjiSession, getLearnedKanjiArray, isKanjiLearned } from '../kanjiSession';
import { convertRomajiToHiragana } from '../romajiToKana';

describe('Kanji curriculum integrity', () => {
  it('contains all unique Kanji including classic N5 set, real words, and no generic mnemonics', () => {
    const n5 = KANJI_LIST.filter((k) => k.level === 'N5');
    const n4 = KANJI_LIST.filter((k) => k.level === 'N4');
    expect(n5.length).toBeGreaterThanOrEqual(130);
    expect(n4.length).toBeGreaterThanOrEqual(400);
    const unique = new Set(KANJI_LIST.map((k) => k.char));
    expect(unique.size).toBe(KANJI_LIST.length);
    for (const ch of '林草虫力夕村玉王石竹糸貝数内') {
      expect(unique.has(ch), `Missing classic N5 Kanji ${ch}`).toBe(true);
    }
    for (const k of KANJI_LIST) {
      expect(k.meaningDe.length).toBeGreaterThan(0);
      expect(k.strokes).toBeGreaterThan(0);
      expect(k.words.length).toBeGreaterThan(0);
      expect(k.mnemonicDe.startsWith('Grundbedeutung:')).toBe(false);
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
