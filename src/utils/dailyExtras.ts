import { buildVocabQuiz, VocabRow } from '../components/VocabView';
import { KANJI_READING_BANK } from '../data/readingBank';
import {
  JlptLevel,
  KanjiLevel,
  KanjiProgress,
  ReadingPassageProgress,
  VocabProgress,
} from '../types/kanji';
import { assessKanjiTextFit } from './comprehensibleInput';
import { isKanjiLearned } from './kanjiSession';
import {
  extractVocabKeysFromKanjiText,
  getVocabProgress,
  isVocabKnown,
  KANJI_VOCAB_LIST,
} from './vocabSync';

export type DailyExtraKind = 'vocab' | 'reading';

export interface DailyExtraQuestion {
  id: string;
  promptDe: string;
  word?: { jp: string; reading: string };
  choices: string[];
  answer: string;
  explanationDe?: string;
}

/** Übung aus „Lesen“ oder „Vokabeln“, die die Tages-Session abschließt. */
export interface DailyExtra {
  id: string;
  kind: DailyExtraKind;
  level: KanjiLevel;
  titleRuby: string;
  introDe?: string;
  textRuby?: string;
  questions: DailyExtraQuestion[];
  passageId?: string;
  /** Wörter, die als verstanden zählen, wenn der ganze Text gelöst ist. */
  textVocabKeys?: string[];
}

export interface DailyExtraInput {
  levelFilter: 'all' | KanjiLevel;
  progress: Record<string, KanjiProgress>;
  vocabKnowledge: Record<string, VocabProgress>;
  readingProgress: Record<string, ReadingPassageProgress>;
}

/** Ab so vielen gelernten Kanji kommen Lesetexte dazu. */
export const READING_UNLOCK = 15;
const QUIZ_QUESTIONS = 3;

function buildVocabExtra(
  { levelFilter, vocabKnowledge }: DailyExtraInput,
  rng: () => number,
): DailyExtra | null {
  // Nur Wörter, die schon einmal vorkamen; die unsicheren zuerst.
  const rows: VocabRow[] = KANJI_VOCAB_LIST.flatMap((item) => {
    const progress = getVocabProgress(vocabKnowledge, item.jp);
    const seen = progress.known || progress.exposures > 0 || progress.lookups > 0;
    if (!seen || (levelFilter !== 'all' && item.level !== levelFilter)) return [];
    const status = isVocabKnown(vocabKnowledge, item.jp) ? 'known' : 'learning';
    return [{ key: item.jp, reading: item.reading, de: item.de, level: item.level, status, progress }];
  });
  const questions = buildVocabQuiz(rows, levelFilter, Math.floor(rng() * 10_000))
    .filter((q) => q.choices.length >= 3)
    .slice(0, QUIZ_QUESTIONS);
  if (questions.length < QUIZ_QUESTIONS) return null;
  return {
    id: 'extra-vocab',
    kind: 'vocab',
    level: (rows.find((r) => r.key === questions[0].key)?.level ?? 'N5') as KanjiLevel,
    titleRuby: 'Wörter aus deinen Übungen',
    questions: questions.map((q) => ({
      id: `vocab-${q.key}`,
      promptDe: 'Was bedeutet dieses Wort?',
      word: { jp: q.key, reading: q.reading },
      choices: q.choices,
      answer: q.de,
    })),
  };
}

function buildReadingExtra({
  levelFilter,
  progress,
  vocabKnowledge,
  readingProgress,
}: DailyExtraInput): DailyExtra | null {
  if (Object.values(progress).filter(isKanjiLearned).length < READING_UNLOCK) return null;
  const allowedLevels: JlptLevel[] = levelFilter === 'N5' || levelFilter === 'N4' ? [levelFilter] : ['N5', 'N4'];
  const solvedAt = (id: string) =>
    readingProgress[id]?.passed ? readingProgress[id].completedAt : '';
  // Erst ungelöste Texte, dann die am längsten nicht gelesenen; zu schwere bleiben draußen.
  const passage = KANJI_READING_BANK.filter((p) => allowedLevels.includes(p.level))
    .map((p) => ({ p, fit: assessKanjiTextFit(p.textJp, p.level, progress, vocabKnowledge) }))
    .filter(({ fit }) => fit.tier !== 'hard')
    .sort(
      (a, b) =>
        solvedAt(a.p.id).localeCompare(solvedAt(b.p.id)) || a.fit.unknownCount - b.fit.unknownCount,
    )[0]?.p;
  if (!passage) return null;
  return {
    id: `extra-${passage.id}`,
    kind: 'reading',
    level: passage.level,
    titleRuby: passage.title,
    introDe: passage.summaryDe,
    textRuby: passage.textJp,
    questions: passage.questions.map((q) => ({
      id: q.id,
      promptDe: q.questionDe,
      choices: q.choices,
      answer: q.answer,
      explanationDe: q.explanationDe,
    })),
    passageId: passage.id,
    textVocabKeys: extractVocabKeysFromKanjiText(passage.textJp),
  };
}

/** Wählt eine Übung, die zum Lernstand passt; passen beide Arten, entscheidet der Zufall. */
export function buildDailyExtras(
  input: DailyExtraInput,
  rng: () => number = Math.random,
): DailyExtra[] {
  const vocab = () => buildVocabExtra(input, rng);
  const reading = () => buildReadingExtra(input);
  const [first, second] = rng() < 0.5 ? [vocab, reading] : [reading, vocab];
  const extra = first() ?? second();
  return extra ? [extra] : [];
}
