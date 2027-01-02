import { buildVocabQuiz, VocabRow } from '../components/VocabView';
import {
  JlptLevel,
  KanjiLevel,
  KanjiProgress,
  ReadingPassageProgress,
  VocabProgress,
} from '../types/kanji';
import { hasOnlyStartedKanji, isKanjiLearned } from './kanjiSession';
import { generateKanjiReading, getFittingPassages } from './readingGenerator';
import { buildReadingExercise, ReadingExercise } from './readingText';
import {
  getVocabProgress,
  isVocabDue,
  isVocabKnown,
  KANJI_VOCAB_LIST,
} from './vocabSync';

export interface DailyExtraQuestion {
  id: string;
  promptDe: string;
  word: { jp: string; reading: string };
  choices: string[];
  answer: string;
}

export interface VocabExtra {
  id: string;
  kind: 'vocab';
  level: KanjiLevel;
  title: string;
  questions: DailyExtraQuestion[];
}

export interface ReadingExtra {
  id: string;
  kind: 'reading';
  exercise: ReadingExercise;
}

/** Übung aus „Lesen“ oder „Vokabeln“, die die Tages-Session abschließt. */
export type DailyExtra = VocabExtra | ReadingExtra;

export interface DailyExtraInput {
  levelFilter: 'all' | KanjiLevel;
  progress: Record<string, KanjiProgress>;
  vocabKnowledge: Record<string, VocabProgress>;
  readingProgress: Record<string, ReadingPassageProgress>;
}

/** Ab so vielen gelernten Kanji kommen Lesetexte dazu. */
export const READING_UNLOCK = 15;
const QUIZ_QUESTIONS = 3;
/** So viele fällige Wörter kommen höchstens in einer Session dran. */
const MAX_DUE_QUESTIONS = 6;
const MIN_READING_QUESTIONS = 3;

function buildVocabExtra(
  { levelFilter, vocabKnowledge, progress: kanjiProgress }: DailyExtraInput,
  rng: () => number,
): VocabExtra | null {
  // Nur Wörter, die schon einmal vorkamen; die unsicheren zuerst.
  const rows: VocabRow[] = KANJI_VOCAB_LIST.flatMap((item) => {
    const progress = getVocabProgress(vocabKnowledge, item.jp);
    const seen = progress.known || progress.exposures > 0 || progress.lookups > 0;
    if (!seen || (levelFilter !== 'all' && item.level !== levelFilter)) return [];
    const status = isVocabKnown(vocabKnowledge, item.jp) ? 'known' : 'learning';
    return [{ key: item.jp, reading: item.reading, de: item.de, level: item.level, status, progress, due: isVocabDue(vocabKnowledge, item.jp) }];
  });
  // Der Vokabelstand ist mit Bunpou geteilt: Gefragt wird nur nach Wörtern, deren Kanji hier dran waren.
  const canAsk = (row: VocabRow) => hasOnlyStartedKanji(row.key, kanjiProgress);
  const questions = buildVocabQuiz(rows, levelFilter, Math.floor(rng() * 10_000), 10, 10, canAsk)
    .filter((q) => q.choices.length >= 3)
    .slice(0, Math.max(QUIZ_QUESTIONS, Math.min(MAX_DUE_QUESTIONS, rows.filter((r) => r.due && canAsk(r)).length)));
  if (questions.length < QUIZ_QUESTIONS) return null;
  return {
    id: 'extra-vocab',
    kind: 'vocab',
    level: (rows.find((r) => r.key === questions[0].key)?.level ?? 'N5') as KanjiLevel,
    title: 'Wörter aus deinen Übungen',
    questions: questions.map((q) => ({
      id: `vocab-${q.key}`,
      promptDe: 'Was bedeutet dieses Wort?',
      word: { jp: q.key, reading: q.reading },
      choices: q.choices,
      answer: q.de,
    })),
  };
}

function buildReadingExtra(
  { levelFilter, progress, readingProgress }: DailyExtraInput,
  rng: () => number,
): ReadingExtra | null {
  if (Object.values(progress).filter(isKanjiLearned).length < READING_UNLOCK) return null;
  const levels: JlptLevel[] = levelFilter === 'N5' || levelFilter === 'N4' ? [levelFilter] : ['N5', 'N4'];
  // Erst die festen Texte, die passen und noch nicht gelöst sind, danach immer neue.
  const passage =
    getFittingPassages(levels, progress).find((p) => !readingProgress[p.id]?.passed) ??
    generateKanjiReading(levels, progress, undefined, rng);
  const exercise = buildReadingExercise(passage, progress);
  if (exercise.questions.length < MIN_READING_QUESTIONS) return null;
  return { id: `extra-${passage.id}`, kind: 'reading', exercise };
}

/** Wählt eine Übung, die zum Lernstand passt. Fällige Wörter kommen immer dran, dann ist ein Text die Zugabe. */
export function buildDailyExtras(
  input: DailyExtraInput,
  rng: () => number = Math.random,
): DailyExtra[] {
  const vocab = () => buildVocabExtra(input, rng);
  const reading = () => buildReadingExtra(input, rng);
  const hasDue = KANJI_VOCAB_LIST.some(
    (item) =>
      (input.levelFilter === 'all' || item.level === input.levelFilter) &&
      isVocabDue(input.vocabKnowledge, item.jp) &&
      hasOnlyStartedKanji(item.jp, input.progress),
  );
  if (hasDue) {
    const both = [vocab(), rng() < 0.5 ? reading() : null];
    return both.filter((extra) => extra !== null);
  }
  const [first, second] = rng() < 0.5 ? [vocab, reading] : [reading, vocab];
  const extra = first() ?? second();
  return extra ? [extra] : [];
}
