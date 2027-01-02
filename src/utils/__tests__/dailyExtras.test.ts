import { describe, expect, it } from 'vitest';
import { KANJI_LIST } from '../../data';
import { KanjiProgress, VocabProgress } from '../../types/kanji';
import { buildDailyExtras, DailyExtraInput, READING_UNLOCK } from '../dailyExtras';
import { buildKanjiSession, hasOnlyStartedKanji } from '../kanjiSession';
import { evaluateWordReading } from '../readingEvaluator';
import { isGeneratedPassage } from '../readingGenerator';
import { KANJI_VOCAB_LIST } from '../vocabSync';

const learned = (stage: number, answers = stage): KanjiProgress => ({
  srsStage: stage,
  manualLearned: false,
  correctCount: answers,
  wrongCount: 0,
  lastPracticedAt: '2026-12-20T10:00:00.000Z',
  nextDueAt: '2026-12-21T10:00:00.000Z',
});
const kanji = (n: number) => Object.fromEntries(KANJI_LIST.slice(0, n).map((k) => [k.char, learned(3)]));
const words = (n: number): Record<string, VocabProgress> =>
  Object.fromEntries(
    KANJI_VOCAB_LIST.filter((v) => v.level === 'N5')
      .slice(0, n)
      .map((v) => [v.jp, { exposures: 1, lookups: 0, known: false, lastSeenAt: null }]),
  );
const input = (patch: Partial<DailyExtraInput>): DailyExtraInput => ({
  levelFilter: 'all',
  progress: {},
  vocabKnowledge: {},
  readingProgress: {},
  ...patch,
});
const sample = (i: DailyExtraInput) => Array.from({ length: 40 }, () => buildDailyExtras(i)).flat();
const kindsOf = (i: DailyExtraInput) => [...new Set(sample(i).map((e) => e.kind))].sort();

describe('Übung am Ende der Tages-Session', () => {
  it('kommt erst dazu, wenn sie zum Lernstand passt', () => {
    expect(kindsOf(input({}))).toEqual([]);
    expect(kindsOf(input({ progress: kanji(READING_UNLOCK - 1), vocabKnowledge: words(60) }))).toEqual(['vocab']);
    expect(kindsOf(input({ progress: kanji(READING_UNLOCK - 1) }))).toEqual([]);
    expect(kindsOf(input({ progress: kanji(100) }))).toEqual(['reading']);
  });

  it('wechselt zwischen Vokabel-Quiz und Lesetext und bleibt lösbar', () => {
    const i = input({ progress: kanji(100), vocabKnowledge: words(60) });
    expect(kindsOf(i)).toEqual(['reading', 'vocab']);
    for (const q of sample(i).flatMap((e) => (e.kind === 'vocab' ? e.questions : []))) {
      expect(q.choices).toContain(q.answer);
      expect(new Set(q.choices).size).toBe(q.choices.length);
    }
  });

  it('stellt fällige Wörter immer nach vorn, höchstens sechs auf einmal', () => {
    const due = Object.fromEntries(
      Object.entries(words(60)).filter(([jp]) => hasOnlyStartedKanji(jp, kanji(100))).map(([key, p], i) => [
        key,
        i < 8 ? { ...p, exposures: 3, known: true, lastSeenAt: `2026-01-0${i + 1}T10:00:00.000Z` } : p,
      ]),
    );
    for (const extras of Array.from({ length: 10 }, () => buildDailyExtras(input({ progress: kanji(100), vocabKnowledge: due })))) {
      const vocab = extras[0];
      expect(vocab.kind).toBe('vocab');
      if (vocab.kind === 'vocab') expect(vocab.questions.map((q) => q.word.jp)).toEqual(Object.keys(due).slice(0, 6));
    }
  });

  it('nimmt feste Texte, bis sie gelöst sind, und erzeugt danach neue', () => {
    const progress = kanji(133);
    const next = (readingProgress: DailyExtraInput['readingProgress']) => {
      const [extra] = buildDailyExtras(input({ progress, readingProgress }));
      return extra.kind === 'reading' ? extra.exercise.passage.id : '';
    };
    const solved: DailyExtraInput['readingProgress'] = {};
    const seen: string[] = [];
    while (!isGeneratedPassage(next(solved))) {
      const id = next(solved);
      seen.push(id);
      solved[id] = { bestScore: 5, total: 5, passed: true, completedAt: '2026-12-28T10:00:00.000Z' };
    }
    expect(seen.length).toBeGreaterThan(0);
    expect(new Set(seen).size).toBe(seen.length);
  });
});

describe('Aufgabenarten in der Tages-Session', () => {
  it('wechseln für dasselbe Kanji auch, wenn es immer als erstes dran ist', () => {
    const typesAt = (stage: number) =>
      new Set(
        Array.from({ length: 6 }, (_, answers) =>
          buildKanjiSession({ mode: 'daily', levelFilter: 'all', count: 5 }, { 水: learned(stage, answers + stage) })[0].type,
        ),
      );
    expect(typesAt(3)).toEqual(new Set(['reading', 'word_reading', 'draw', 'meaning']));
    expect(typesAt(2)).toEqual(new Set(['all_readings', 'word_reading', 'reading', 'meaning']));
  });
});

describe('Vokabel-Quiz nur mit gelernten Kanji', () => {
  const omou = { 思う: { exposures: 1, lookups: 0, known: false, lastSeenAt: null } };
  const vocabWords = (i: DailyExtraInput) =>
    sample(i).flatMap((e) => (e.kind === 'vocab' ? e.questions.map((q) => q.word.jp) : []));

  it('lässt ein Wort aus Bunpou weg, dessen Kanji hier noch nicht dran war', () => {
    const vocabKnowledge = { ...words(60), ...omou };
    const progress = { 水: learned(3) };
    for (const jp of vocabWords(input({ vocabKnowledge, progress }))) {
      expect(hasOnlyStartedKanji(jp, progress)).toBe(true);
    }
    expect(vocabWords(input({ vocabKnowledge, progress }))).not.toContain('思う');
  });

  it('erkennt Wörter ohne Kanji und mit Wiederholungszeichen', () => {
    expect(hasOnlyStartedKanji('ひらがな', {})).toBe(true);
    expect(hasOnlyStartedKanji('人々', { 人: learned(1) })).toBe(true);
    expect(hasOnlyStartedKanji('食べ物', { 食: learned(1) })).toBe(false);
  });
});

describe('Lesung im Wort-Quiz', () => {
  it('nimmt ohne Bedeutungs-Hinweis auch eine zweite richtige Lesung an', () => {
    const word = { jp: '一日', reading: 'いちにち', de: 'ein Tag' };
    expect(evaluateWordReading(word, 'ついたち').ok).toBe(true);
    expect(evaluateWordReading(word, 'いちじつ').ok).toBe(false);
  });
});
