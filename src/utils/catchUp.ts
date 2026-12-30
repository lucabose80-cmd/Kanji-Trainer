import { buildVocabQuiz, VocabRow } from '../components/VocabView';
import { KANJI_LIST } from '../data';
import { KanjiEntry, KanjiSessionCard, UserState } from '../types/kanji';
import type { VocabExtra } from './dailyExtras';
import { buildChoices, compareReviewAge, getKanjiProgress, isKanjiLearned, recordKanjiResult } from './kanjiSession';
import type { LearningPause } from './learningPause';
import { getPracticeWords } from './soundChange';
import { getTodayKey } from './storage';
import { getVocabProgress, isVocabKnown, KANJI_VOCAB_LIST, KanjiVocabItem } from './vocabSync';

const ROUND_SIZE = 12;
const VOCAB_PER_ROUND = 4;
const DONT_KNOW = 'Weiß ich nicht mehr';

export interface CatchUpPending {
  kanji: KanjiEntry[];
  vocab: KanjiVocabItem[];
}

/** Gekonntes, das seit der Rückkehr noch nicht dran war; das am längsten nicht Geübte zuerst. */
export function getCatchUpPending(
  { progress, vocabKnowledge }: Pick<UserState, 'progress' | 'vocabKnowledge'>,
  pause: LearningPause | null,
): CatchUpPending {
  if (!pause) return { kanji: [], vocab: [] };
  const beforeReturn = (iso: string | null) => !iso || getTodayKey(new Date(iso)) < pause.returnDay;
  const seenAt = (item: KanjiVocabItem) => getVocabProgress(vocabKnowledge, item.jp).lastSeenAt ?? '';
  return {
    kanji: KANJI_LIST.filter(
      ({ char }) => isKanjiLearned(progress[char]) && beforeReturn(progress[char].lastPracticedAt),
    ).sort((a, b) => compareReviewAge(progress[a.char], progress[b.char])),
    vocab: KANJI_VOCAB_LIST.filter(
      (item) => isVocabKnown(vocabKnowledge, item.jp) && beforeReturn(seenAt(item)),
    ).sort((a, b) => seenAt(a).localeCompare(seenAt(b))),
  };
}

export function describeCatchUpPending({ kanji, vocab }: CatchUpPending): string {
  return [
    kanji.length > 0 ? `${kanji.length} Kanji` : '',
    vocab.length > 0 ? `${vocab.length} ${vocab.length === 1 ? 'Wort' : 'Wörter'}` : '',
  ]
    .filter(Boolean)
    .join(' und ');
}

/** Am liebsten ein Wort, dessen übrige Kanji auch gelernt sind, sonst scheitert es an ihnen. */
function pickFairWordIndex(kanji: KanjiEntry, progress: UserState['progress']): number {
  const index = getPracticeWords(kanji).findIndex((w) =>
    Array.from(w.jp).every((c) => !/\p{Script=Han}/u.test(c) || c === '々' || isKanjiLearned(progress[c])),
  );
  return Math.max(0, index);
}

/** Eine Frage je Kanji und Wort; fehlt es an einem von beiden, füllt das andere die Runde. */
export function buildCatchUpRound(
  state: Pick<UserState, 'progress' | 'vocabKnowledge'>,
  pause: LearningPause | null,
): { cards: KanjiSessionCard[]; extras: VocabExtra[] } {
  const pending = getCatchUpPending(state, pause);
  const vocabCount = Math.min(
    pending.vocab.length,
    Math.max(VOCAB_PER_ROUND, ROUND_SIZE - pending.kanji.length),
  );
  const cards = pending.kanji.slice(0, ROUND_SIZE - vocabCount).map((k, idx): KanjiSessionCard =>
    idx % 3 === 2
      ? { id: `catchup-${k.char}`, char: k.char, type: 'meaning', choices: buildChoices(k, KANJI_LIST, 'meaning') }
      : { id: `catchup-${k.char}`, char: k.char, type: 'word_reading', wordIndex: pickFairWordIndex(k, state.progress) },
  );
  return { cards, extras: buildVocabPages(state, pending.vocab.slice(0, vocabCount)) };
}

function buildVocabPages(
  { vocabKnowledge }: Pick<UserState, 'vocabKnowledge'>,
  asked: KanjiVocabItem[],
): VocabExtra[] {
  const askedKeys = new Set(asked.map((item) => item.jp));
  // Das Quiz fragt zuerst, was „am Lernen“ ist; die übrigen Wörter liefern nur falsche Antworten.
  const rows = KANJI_VOCAB_LIST.map((item): VocabRow => ({
    key: item.jp,
    reading: item.reading,
    de: item.de,
    level: item.level,
    status: askedKeys.has(item.jp) ? 'learning' : 'known',
    progress: getVocabProgress(vocabKnowledge, item.jp),
  }));
  const questions = buildVocabQuiz(rows, 'all', Math.floor(Math.random() * 10_000), asked.length)
    .map((q) => ({
      id: `vocab-${q.key}`,
      promptDe: 'Was bedeutet dieses Wort?',
      word: { jp: q.key, reading: q.reading },
      choices: [...q.choices, DONT_KNOW],
      answer: q.de,
    }));
  const pages: VocabExtra[] = [];
  for (let i = 0; i < questions.length; i += VOCAB_PER_ROUND) {
    pages.push({
      id: `catchup-vocab-${i}`,
      kind: 'vocab',
      level: asked[i].level,
      title: 'Kennst du diese Wörter noch?',
      questions: questions.slice(i, i + VOCAB_PER_ROUND),
    });
  }
  return pages;
}

/** Was nach der Pause nicht mehr sitzt, gilt nicht länger als gelernt und kommt bald wieder. */
export function recordCatchUpKanji(state: UserState, char: string, isCorrect: boolean): UserState {
  const next = recordKanjiResult(state, char, isCorrect);
  if (isCorrect) return next;
  const entry = getKanjiProgress(next.progress, char);
  const srsStage = Math.min(entry.srsStage, 2);
  return {
    ...next,
    progress: {
      ...next.progress,
      [char]: {
        ...entry,
        manualLearned: false,
        srsStage,
        dayStart: { day: getTodayKey(), stage: srsStage, isNew: false },
      },
    },
  };
}
