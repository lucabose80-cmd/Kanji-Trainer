import { describe, expect, it, vi } from 'vitest';
import { getKanjiByChar, KANJI_LIST } from '../../data';
import { KANJI_READING_BANK } from '../../data/readingBank';
import { READING_TEMPLATES } from '../../data/readingTemplates';
import { KanjiProgress } from '../../types/kanji';

vi.mock('../../firebase', () => ({ db: {} }));

const { fillTemplate, generateKanjiReading, getFittingPassages } = await import('../readingGenerator');
const { buildReadingExercise, checkTokenReading, countableWords, fitTextToProgress, MAX_UNSURE_KANJI } = await import(
  '../readingText'
);

const learned: KanjiProgress = {
  srsStage: 3,
  manualLearned: false,
  correctCount: 3,
  wrongCount: 0,
  lastPracticedAt: '2026-12-20T10:00:00.000Z',
  nextDueAt: null,
};
const first = (n: number) => Object.fromEntries(KANJI_LIST.slice(0, n).map((k) => [k.char, learned]));
const everything = first(KANJI_LIST.length);
const exerciseFor = (textJp: string, progress: Record<string, KanjiProgress>) =>
  buildReadingExercise({ id: 'x', level: 'N5', title: '', genreDe: '', summaryDe: '', textJp }, progress);
const shown = (textJp: string, progress: Record<string, KanjiProgress>) =>
  exerciseFor(textJp, progress).tokens.map((t) => (t.inKana ? t.reading : t.text)).join('');
/** Kanji auf dem Bildschirm, die noch nicht gelernt sind. */
const unsureOnScreen = (text: string, progress: Record<string, KanjiProgress>) =>
  [...new Set(text)].filter((ch) => /[\u4e00-\u9faf]/.test(ch) && !progress[ch]);

const ALL_TEXTS = [
  ...KANJI_READING_BANK.map((p) => p.textJp),
  // Jeder Wert jeder Vorlage kommt mindestens einmal vor.
  ...READING_TEMPLATES.flatMap((t) =>
    Array.from({ length: Math.max(...Object.values(t.slots).map((s) => s.length)) }, (_, i) => {
      let slot = 0;
      const sizes = Object.values(t.slots).map((s) => s.length);
      return fillTemplate(t, () => ((i % sizes[slot]) + 0.5) / sizes[slot++]).textJp;
    }),
  ),
];

describe('Lesetexte passen zum Kanji-Lernstand', () => {
  it.each([0, 5, 20, 60, 100, 133, 200, 299])('zeigen bei %i gelernten Kanji höchstens zwei unsichere', (n) => {
    const progress = first(n);
    for (let i = 0; i < 40; i += 1) {
      const passage = generateKanjiReading(['N5', 'N4'], progress);
      const { title, tokens, questions } = buildReadingExercise(passage, progress);
      const screen = [...title, ...tokens].map((t) => (t.inKana ? t.reading : t.text)).join('');
      expect(unsureOnScreen(screen, progress).length, screen).toBeLessThanOrEqual(MAX_UNSURE_KANJI);
      if (n >= 20) expect(questions.length, screen).toBeGreaterThanOrEqual(3);
    }
  });

  it('nehmen mit genug Kanji nur Texte, die ohne Hiragana-Ersatz passen', () => {
    const progress = first(133);
    for (let i = 0; i < 40; i += 1) {
      expect(fitTextToProgress(generateKanjiReading(['N5'], progress).textJp, progress).hiddenWords).toBe(0);
    }
    expect(getFittingPassages(['N5', 'N4'], first(20))).toEqual([]);
    expect(getFittingPassages(['N5', 'N4'], everything)).toHaveLength(KANJI_READING_BANK.length);
  });

  it('schreiben Wörter mit weiteren unsicheren Kanji in Hiragana', () => {
    const text = '電車[でんしゃ]で学校[がっこう]へ行[い]きます。';
    expect(shown(text, everything)).toBe('電車で学校へ行きます。');
    expect(shown(text, { 電: learned, 車: learned, 学: learned })).toBe('電車で学校へ行きます。');
    expect(shown(text, { 電: { ...learned, srsStage: 2 }, 車: learned })).toMatch(/^電車で(がっこうへ行|学校へい)きます。$/);
  });

  it('wechseln den Text', () => {
    const texts = Array.from({ length: 60 }, () => generateKanjiReading(['N5', 'N4'], first(133)).textJp);
    expect(new Set(texts).size).toBeGreaterThan(30);
    const { title } = generateKanjiReading(['N5'], first(133));
    for (let i = 0; i < 20; i += 1) expect(generateKanjiReading(['N5'], first(133), title).title).not.toBe(title);
  });
});

describe('Abfrage der Lesungen im Text', () => {
  it('fragt nicht nach Kanji, die noch nie dran waren', () => {
    const { 起: _, ...progress } = everything;
    const { tokens, questions, unsureKanji } = exerciseFor(KANJI_READING_BANK[0].textJp, progress);
    expect(unsureKanji).toEqual(['起']);
    expect(questions).toHaveLength(5);
    expect(questions).not.toContain(tokens.findIndex((t) => t.text === '起'));
  });

  it('fragt unsichere Kanji immer ab und nimmt die Lesung aus dem Text', () => {
    const progress = { ...everything, 起: { ...learned, srsStage: 1 } };
    const { tokens, questions, unsureKanji } = exerciseFor(KANJI_READING_BANK[0].textJp, progress);
    expect(unsureKanji).toEqual(['起']);
    expect(questions).toHaveLength(5);
    const at = tokens.findIndex((t) => t.text === '起');
    expect(questions).toContain(at);
    for (const ok of ['お', 'o', 'おき', 'okimasu']) expect(checkTokenReading(tokens, at, ok), ok).toBe(true);
    for (const bad of ['', 'おく', 'き', 'おきますよ']) expect(checkTokenReading(tokens, at, bad), bad).toBe(false);
  });

  it('kennt gleichwertige Lesungen', () => {
    const { tokens } = exerciseFor('明日[あした]、二十分[にじゅっぷん]歩[ある]きます。', everything);
    expect(checkTokenReading(tokens, 0, 'asu')).toBe(true);
    expect(checkTokenReading(tokens, 0, 'kyou')).toBe(false);
    const minutes = tokens.findIndex((t) => t.text === '二十分');
    expect(checkTokenReading(tokens, minutes, 'にじっぷん')).toBe(true);
  });

  it('findet in allen Texten zu jedem Kanji-Wort das richtige Wort der Liste', () => {
    for (const text of ALL_TEXTS) {
      expect(text).not.toMatch(/[{}]|undefined/);
      const { tokens } = exerciseFor(text, everything);
      expect(tokens.map((t) => (t.reading ? `${t.text}[${t.reading}]` : t.text)).join('')).toBe(text);
      for (const t of tokens.filter((x) => x.reading)) {
        expect(t.word, `${t.text}[${t.reading}] in ${text}`).toBeDefined();
        for (const ch of t.text) expect(getKanjiByChar(ch), ch).toBeDefined();
      }
    }
  });

  it('zählt gebeugte Wörter unter ihrer Wörterbuchform', () => {
    const { tokens } = exerciseFor('毎朝[まいあさ]六時[ろくじ]に起[お]きます。コーヒーを飲[の]みます。', everything);
    expect(countableWords(tokens)).toEqual(['毎朝', '起きる', 'コーヒー', '飲む']);
  });
});
