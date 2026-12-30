import { describe, expect, it } from 'vitest';
import { KANJI_LIST } from '../../data';
import { SHARED_VOCAB_LIST } from '../../data/sharedVocab';
import { buildKanjiSession } from '../kanjiSession';
import { evaluateWordReading, evaluateWrittenReadings, getAllKanjiReadings, normalizeReading } from '../readingEvaluator';
import { describeSoundChanges, findSoundChanges, getPossibleSoundForms, getPracticeWords, getSoundChangeExamples } from '../soundChange';

const find = (char: string) => KANJI_LIST.find((k) => k.char === char)!;

describe('Lautwechsel in Zusammensetzungen', () => {
  it.each([
    ['三百', 'さんびゃく', '百 ひゃく → びゃく'],
    ['六百', 'ろっぴゃく', '六 ろく → ろっ、百 ひゃく → ぴゃく'],
    ['三百円', 'さんびゃくえん', '百 ひゃく → びゃく'],
    ['学校', 'がっこう', '学 がく → がっ'],
    ['二十分', 'にじゅっぷん', '十 じゅう → じゅっ、分 ふん → ぷん'],
    ['手紙', 'てがみ', '紙 かみ → がみ'],
    ['時々', 'ときどき', '時 とき → どき'],
    ['二百', 'にひゃく', ''],
    ['学生', 'がくせい', ''],
    ['今日', 'きょう', ''],
  ])('erklärt %s (%s)', (jp, reading, text) => {
    expect(describeSoundChanges(jp, reading)).toBe(text);
  });

  it('findet in der Vokabelliste viele Wörter mit Lautwechsel', () => {
    const changed = SHARED_VOCAB_LIST.filter((v) => findSoundChanges(v.jp, v.reading)?.length);
    expect(changed.length).toBeGreaterThan(90);
  });

  it('nennt zu jeder veränderten Lesung ein Beispielwort', () => {
    expect(getSoundChangeExamples('百').map((e) => [e.to, e.word.jp])).toEqual([
      ['びゃく', '三百'],
      ['ぴゃく', '六百'],
      ['ひゃっ', '百貨店'],
    ]);
    expect(getSoundChangeExamples('学').map((e) => e.word.jp)).toEqual(['学校']);
    expect(getSoundChangeExamples('母')).toEqual([]);
  });

  it('wertet mitgeschriebene veränderte Lesungen nicht als Fehler, sie ersetzen aber keine Grundlesung', () => {
    const extra = { 百: ['びゃく', 'ぴゃく'], 本: ['ぼん', 'ぽん'], 学: ['がっ'], 花: ['ばな'], 国: ['ごく'], 十: ['じっ'] };
    for (const [char, forms] of Object.entries(extra)) {
      const res = evaluateWrittenReadings(find(char), [...getAllKanjiReadings(find(char)), ...forms].join(' '));
      expect(res, char).toMatchObject({ ok: true, extra: [] });
    }
    const only = evaluateWrittenReadings(find('百'), 'もも びゃく');
    expect(only).toMatchObject({ ok: false, missing: ['ヒャク'], extra: [] });
    expect(only.note).toContain('びゃく ist ひゃく mit Lautwechsel, etwa in 三百 (さんびゃく).');
    expect(evaluateWrittenReadings(find('百'), 'もも ひゃく さん')).toMatchObject({ ok: false, extra: ['さん'], note: '' });
  });

  it('bietet veränderte Formen nicht als falsche Auswahl an', () => {
    for (const k of KANJI_LIST) {
      const own = new Set(getAllKanjiReadings(k));
      const { choices } = buildKanjiSession({ mode: 'single', levelFilter: 'all', singleChar: k.char }, {}).find(
        (c) => c.type === 'all_readings',
      )!;
      const wrong = choices!.filter((r) => !own.has(r)).map(normalizeReading);
      for (const form of getPossibleSoundForms(k.char)) expect(wrong, k.char).not.toContain(form);
    }
  });
});

describe('Wörter mit Lautwechsel abfragen', () => {
  const practiced = Object.fromEntries(
    KANJI_LIST.map((k) => [k.char, { srsStage: 1, manualLearned: false, correctCount: 1, wrongCount: 0, lastPracticedAt: null, nextDueAt: null }]),
  );
  const asked = (char: string, progress: typeof practiced = practiced) => {
    const words = getPracticeWords(find(char));
    return Array.from({ length: 200 }, () => {
      const card = buildKanjiSession({ mode: 'single', levelFilter: 'all', singleChar: char }, progress).find((c) => c.type === 'word_reading')!;
      return words[card.wordIndex!].jp;
    });
  };

  it('fragt bei „Wort lesen“ alle Wörter ab, in denen sich dieses Kanji verändert', () => {
    expect(new Set(asked('百'))).toEqual(new Set(['三百', '六百', '八百']));
    expect(new Set(asked('千'))).toEqual(new Set(['三千']));
    expect(new Set(asked('母'))).toEqual(new Set(['母']));
  });

  it('nimmt nur Wörter, deren übrige Kanji schon dran waren', () => {
    expect(new Set(asked('百', { 三: practiced.三 }))).toEqual(new Set(['三百']));
    for (let i = 0; i < 30; i += 1) {
      const progress = Object.fromEntries(KANJI_LIST.slice(0, 5 + i * 8).map((k) => [k.char, { ...practiced.三, srsStage: 1 + (i % 4) }]));
      for (const card of buildKanjiSession({ mode: 'daily', levelFilter: 'all', count: 40 }, progress)) {
        if (card.type !== 'word_reading') continue;
        const word = getPracticeWords(find(card.char))[card.wordIndex!].jp;
        for (const c of word) if (/\p{Script=Han}/u.test(c) && c !== '々' && c !== card.char) expect(progress[c], word).toBeDefined();
      }
    }
  });

  it('kennt gleichwertige Lesungen der Zählwörter', () => {
    const word = (jp: string) => SHARED_VOCAB_LIST.find((v) => v.jp === jp)!;
    expect(evaluateWordReading(word('十本'), 'じっぽん').ok).toBe(true);
    expect(evaluateWordReading(word('三階'), 'さんかい').ok).toBe(true);
    expect(evaluateWordReading(word('六百'), 'ろくひゃく').ok).toBe(false);
  });
});
