import { describe, expect, it } from 'vitest';
import { KANJI_LIST } from '../../data';
import { buildKanjiSession, getLearnedKanjiArray, isKanjiLearned } from '../kanjiSession';
import { evaluateWordReading, evaluateWrittenReadings } from '../readingEvaluator';
import { OTHER_VALID_READINGS } from '../../data/otherReadings';
import { convertRomajiToHiragana } from '../romajiToKana';

describe('Kanji curriculum integrity', () => {
  it('contains 968 unique Kanji with complete metadata, zero missing own-word Kanji, and real words', () => {
    const n5 = KANJI_LIST.filter((k) => k.level === 'N5');
    const n4 = KANJI_LIST.filter((k) => k.level === 'N4');
    expect(n5.length).toBeGreaterThanOrEqual(130);
    expect(n4.length).toBeGreaterThanOrEqual(160);
    // Every kanji of the usual N4 lists is there; the rest is marked as extra.
    for (const ch of '主死洋堂回民県低区門') expect(n4.some((k) => k.char === ch), ch).toBe(true);
    expect(KANJI_LIST.filter((k) => k.level === 'Extra').length).toBe(669);
    expect(KANJI_LIST.findIndex((k) => k.level === 'Extra')).toBe(n5.length + n4.length);
    const unique = new Set(KANJI_LIST.map((k) => k.char));
    expect(unique.size).toBe(KANJI_LIST.length);
    expect(unique.size).toBe(968);
    for (const ch of '林草虫力夕村玉王石竹糸貝数内') {
      expect(unique.has(ch), `Missing classic N5 Kanji ${ch}`).toBe(true);
    }
    for (const k of KANJI_LIST) {
      expect(k.meaningDe.length).toBeGreaterThan(0);
      expect(k.onyomi.length + k.kunyomi.length).toBeGreaterThan(0);
      expect(k.strokes).toBeGreaterThan(0);
      expect(k.words.length).toBeGreaterThan(0);
      expect(k.mnemonicDe.startsWith('Grundbedeutung:')).toBe(false);
      if (k.level !== 'Extra') expect(k.mnemonicDe, k.char).not.toMatch(/^Merke dir/);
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

describe('readingEvaluator', () => {
  it('requires every written reading in any order without separating Kun and On', () => {
    const find = (char: string) => KANJI_LIST.find((k) => k.char === char)!;
    const ichi = find('一');
    for (const input of ['ひとつ イチ イツ', 'いち、ひと、いつ', 'itsu, ichi, hitotsu', 'イチ　ひと(つ)　いつ']) {
      expect(evaluateWrittenReadings(ichi, input).ok, input).toBe(true);
    }
    expect(evaluateWrittenReadings(ichi, 'ひとつ いつ')).toMatchObject({ ok: false, missing: ['イチ'], extra: [] });
    expect(evaluateWrittenReadings(ichi, 'ichi hitotsu itsu san')).toMatchObject({ ok: false, missing: [], extra: ['さん'] });

    for (const k of KANJI_LIST) {
      const all = getAllKanjiReadings(k);
      expect(evaluateWrittenReadings(k, [...all].reverse().join(' ')).ok, k.char).toBe(true);
      if (all.length > 1) expect(evaluateWrittenReadings(k, all.slice(1).join(' ')).ok, k.char).toBe(false);
    }

    // Ein gemeinsamer Stamm zählt nur für eine der beiden Lesungen
    expect(evaluateWrittenReadings(find('回'), 'まわ カイ').ok).toBe(false);
    // Gültige Lesung außerhalb des Trainers (よ) ist kein Fehler
    const yon = find('四');
    expect(evaluateWrittenReadings(yon, [...getAllKanjiReadings(yon), 'よ'].join(' ')).ok).toBe(true);
  });

  it('prüft Lesungen auch einzeln nacheinander', () => {
    const find = (char: string) => KANJI_LIST.find((k) => k.char === char)!;
    const ichi = find('一');
    const first = evaluateWrittenReadings(ichi, 'ichi');
    expect(first).toMatchObject({ ok: false, found: ['イチ'], extra: [], note: '' });
    const again = evaluateWrittenReadings(ichi, 'いち', first.found);
    expect(again).toMatchObject({ ok: false, found: ['イチ'], extra: [], note: 'いち hast du schon.' });
    const second = evaluateWrittenReadings(ichi, 'hitotsu', first.found);
    expect(second).toMatchObject({ ok: false, found: ['イチ', 'ひと(つ)'], extra: [] });
    expect(evaluateWrittenReadings(ichi, 'itsu', second.found)).toMatchObject({ ok: true, missing: [] });
    expect(evaluateWrittenReadings(ichi, 'san', second.found)).toMatchObject({ ok: false, extra: ['さん'] });

    // Eine schon gezeigte Lesung füllt nicht die zweite mit gleichem Stamm
    const mawa = evaluateWrittenReadings(find('回'), 'まわ');
    expect(mawa.found).toHaveLength(1);
    const shown = evaluateWrittenReadings(find('回'), mawa.found[0], mawa.found);
    expect(shown).toMatchObject({ found: mawa.found, extra: [] });

    for (const k of KANJI_LIST) {
      const all = getAllKanjiReadings(k);
      for (const order of [all, [...all].reverse()]) {
        let found: string[] = [];
        for (const r of order) {
          const res = evaluateWrittenReadings(k, r, found);
          expect(res.extra, `${k.char} ${r}`).toEqual([]);
          found = res.found;
        }
        expect([...found].sort(), k.char).toEqual([...all].sort());
      }
    }
  });

  it('evaluates contextual word readings accurately', () => {
    const ichi = KANJI_LIST.find((k) => k.char === '一')!;
    const dayWord = ichi.words.find((w) => w.jp === '一日') ?? ichi.words[0];
    expect(evaluateWordReading(dayWord, dayWord.reading).ok).toBe(true);
    expect(evaluateWordReading(dayWord, 'ぜんぜんちがう').ok).toBe(false);
  });
});

import { createDefaultState } from '../storage';
import { cleanTextForTts, formatReadingsForTts, getKanjiReadingsSpeakText } from '../tts';

describe('tts', () => {
  it('cleans okurigana parens and separators for Japanese TTS', () => {
    expect(cleanTextForTts('ひと(つ)')).toBe('ひとつ');
    expect(cleanTextForTts('イチ・イツ')).toBe('イチ、イツ');
    expect(formatReadingsForTts(['ひと(つ)', 'よっ(つ)'])).toBe('ひとつ、よっつ');
    const ichi = KANJI_LIST.find((k) => k.char === '一')!;
    expect(getKanjiReadingsSpeakText(ichi)).toBe('ひとつ、イチ');
  });

  it('defaults TTS settings to normal speed and autoSpeak enabled', () => {
    const state = createDefaultState();
    expect(state.settings.ttsSpeed).toBe('normal');
    expect(state.settings.autoSpeak).toBe(true);
    expect(state.seenIntroIds).toEqual([]);
  });
});

describe('SRS ordering & progressive difficulty', () => {
  it('places SRS-due kanji strictly before fresh kanji and asks mostly readings at stage >= 2', () => {
    const overdue = (srsStage: number) => ({
      srsStage,
      manualLearned: false,
      correctCount: srsStage,
      wrongCount: 0,
      lastPracticedAt: new Date(Date.now() - 86_400_000 * 3).toISOString(),
      nextDueAt: new Date(Date.now() - 86_400_000).toISOString(),
    });
    const session = buildKanjiSession(
      { mode: 'daily', levelFilter: 'N5', count: 6 },
      {
        日: overdue(0),
        月: overdue(2),
        火: overdue(3),
      },
    );
    expect(session.slice(0, 3).map((c) => c.char)).toContain('日');
    expect(session.slice(0, 3).map((c) => c.char)).toContain('月');
    expect(session.slice(0, 3).map((c) => c.char)).toContain('火');

    const card0 = session.find((c) => c.char === '日')!;
    const card2 = session.find((c) => c.char === '月')!;
    const card3 = session.find((c) => c.char === '火')!;
    expect(['meaning', 'context']).toContain(card0.type);
    expect(['all_readings', 'word_reading', 'reading', 'meaning']).toContain(card2.type);
    expect(['reading', 'word_reading', 'draw', 'meaning']).toContain(card3.type);
  });
});

import { evaluateAllReadings, getAllKanjiReadings, normalizeReading } from '../readingEvaluator';

describe('all_readings quiz', () => {
  it('evaluates all relevant Kun and On readings including 3-4 reading Kanji', () => {
    const hi = KANJI_LIST.find((k) => k.char === '日')!;
    const expected = getAllKanjiReadings(hi);
    expect(expected.length).toBe(4);
    expect(evaluateAllReadings(hi, expected).ok).toBe(true);
    const missingOne = evaluateAllReadings(hi, expected.slice(0, 3));
    expect(missingOne.ok).toBe(false);
    expect(missingOne.missing).toEqual([expected[3]]);
    const extraOne = evaluateAllReadings(hi, [...expected, 'さん']);
    expect(extraOne.ok).toBe(false);
    expect(extraOne.extra).toEqual(['さん']);
  });

  it('builds unique distractor choices containing every reading of the target Kanji', () => {
    const single = buildKanjiSession({ mode: 'single', levelFilter: 'all', singleChar: '日' }, {});
    const card = single.find((c) => c.type === 'all_readings')!;
    expect(card).toBeDefined();
    expect(card.choices).toBeDefined();
    const hi = KANJI_LIST.find((k) => k.char === '日')!;
    const expected = getAllKanjiReadings(hi);
    for (const r of expected) {
      expect(card.choices).toContain(r);
    }
    expect(card.choices!.length).toBeGreaterThanOrEqual(6);
    const norms = card.choices!.map(normalizeReading);
    expect(new Set(norms).size).toBe(norms.length);
  });
});

describe('Lesungen aus dem Alltag', () => {
  const find = (char: string) => KANJI_LIST.find((k) => k.char === char)!;
  const stem = (r: string) => normalizeReading(r.replace(/\(.*?\)/g, ''));

  it.each([
    ['上', 'のぼ(る)', '上る'],
    ['下', 'お(りる)', '下りる'],
    ['生', 'なま', '生ビール'],
    ['空', 'す(く)', '空く'],
    ['合', 'あい', '試合'],
    ['混', 'こ(む)', '混む'],
    ['嫌', 'ゲン', '機嫌'],
    ['噌', 'ソ', '味噌'],
  ])('fragt %s auch als %s ab, mit Beispielwort %s', (char, reading, word) => {
    const kanji = find(char);
    expect(getAllKanjiReadings(kanji)).toContain(reading);
    expect(kanji.words.find((w) => w.jp === word)?.reading).toContain(stem(reading));
  });

  it.each([
    ['百', 'もも'],
    ['京', 'みやこ'],
    ['勉', 'つとめる'],
    ['勉', 'つと'],
    ['猫', 'びょう'],
    ['誰', 'すい'],
  ])('verlangt bei %s das seltene %s nicht und wertet es nicht als Fehler', (char, rare) => {
    const kanji = find(char);
    const asked = getAllKanjiReadings(kanji);
    expect(asked.flatMap((r) => [normalizeReading(r), stem(r)])).not.toContain(rare);
    const res = evaluateWrittenReadings(kanji, [rare, ...asked].join(' '));
    expect(res).toMatchObject({ ok: true, extra: [] });
    expect(res.note).toContain(`${rare} gibt es auch`);
  });

  it('führt keine Lesung zugleich als gefragt und als nicht gefragt', () => {
    for (const [char, other] of Object.entries(OTHER_VALID_READINGS)) {
      const asked = getAllKanjiReadings(find(char)).map(normalizeReading);
      expect(other.filter((r) => asked.includes(r)), char).toEqual([]);
    }
  });

  it('nimmt bei gleich geschriebenen Wörtern beide Lesungen an', () => {
    for (const [char, jp, input] of [['空', '空く', 'あく'], ['皆', '皆', 'みんな']]) {
      expect(evaluateWordReading(find(char).words.find((w) => w.jp === jp)!, input).ok, jp).toBe(true);
    }
  });
});
