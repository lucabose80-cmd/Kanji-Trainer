import { describe, expect, it } from 'vitest';
import { KANJI_LIST } from '../../data';
import { buildKanjiSession, getLearnedKanjiArray, isKanjiLearned } from '../kanjiSession';
import { convertRomajiToHiragana } from '../romajiToKana';

describe('Kanji curriculum integrity', () => {
  it('contains 719 unique Kanji with complete metadata, zero missing own-word Kanji, and real words', () => {
    const n5 = KANJI_LIST.filter((k) => k.level === 'N5');
    const n4 = KANJI_LIST.filter((k) => k.level === 'N4');
    expect(n5.length).toBeGreaterThanOrEqual(130);
    expect(n4.length).toBeGreaterThanOrEqual(580);
    const unique = new Set(KANJI_LIST.map((k) => k.char));
    expect(unique.size).toBe(KANJI_LIST.length);
    expect(unique.size).toBe(719);
    for (const ch of '林草虫力夕村玉王石竹糸貝数内') {
      expect(unique.has(ch), `Missing classic N5 Kanji ${ch}`).toBe(true);
    }
    for (const k of KANJI_LIST) {
      expect(k.meaningDe.length).toBeGreaterThan(0);
      expect(k.onyomi.length + k.kunyomi.length).toBeGreaterThan(0);
      expect(k.strokes).toBeGreaterThan(0);
      expect(k.words.length).toBeGreaterThan(0);
      expect(k.mnemonicDe.startsWith('Grundbedeutung:')).toBe(false);
      for (const w of k.words) {
        const chars = w.jp.match(/[\u4e00-\u9faf\u3400-\u4dbf]/g) || [];
        for (const ch of chars) {
          expect(unique.has(ch), `Missing Kanji ${ch} in ${k.char} word ${w.jp}`).toBe(true);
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

  it('starts strictly in logical curriculum order on empty progress', () => {
    expect(
      buildKanjiSession({ mode: 'daily', levelFilter: 'all', count: 8 }, {}).map((c) => c.char),
    ).toEqual(['一', '二', '三', '四', '五', '六', '七', '八']);
    expect(
      buildKanjiSession({ mode: 'category', categoryId: 'basics', levelFilter: 'all', count: 8 }, {}).map((c) => c.char),
    ).toEqual(['一', '二', '三', '四', '五', '六', '七', '八']);
    expect(
      buildKanjiSession({ mode: 'category', categoryId: 'time', levelFilter: 'all', count: 5 }, {}).map((c) => c.char),
    ).toEqual(['日', '月', '年', '時', '間']);
  });
});
