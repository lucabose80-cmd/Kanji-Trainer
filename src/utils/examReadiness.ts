import { doc, onSnapshot, Unsubscribe } from 'firebase/firestore';
import { KANJI_LIST } from '../data';
import { SHARED_VOCAB_LIST } from '../data/sharedVocab';
import { db } from '../firebase';
import { JlptLevel, KanjiLevel, UserState } from '../types/kanji';
import { isKanjiLearned } from './kanjiSession';
import { isVocabKnown } from './vocabSync';

/** Shares from 0 to 1 that only the Bunpou-Trainer knows; it adds them to its cloud backup. */
export type GrammarAppShares = Record<'grammar' | 'reading' | 'listening', number>;
export type GrammarAppReadiness = Record<JlptLevel, GrammarAppShares> & { resetAt?: string | null };

export interface ExamReadiness {
  /** 0 to 100, rounded down so that 100 means everything is done. */
  percent: number;
  kanji: { done: number; total: number };
  vocab: { done: number; total: number };
}

/** Must match `examReadiness.ts` in the Bunpou-Trainer, so that both apps show the same percentage. */
const WEIGHTS = { kanji: 1 / 6, vocab: 1 / 6, grammar: 1 / 6, reading: 1 / 6, listening: 1 / 3 };

export const toPercent = (share: number) => Math.floor(share * 100 + 1e-9);

/** N4 builds on N5, so it asks for the kanji and words of both. */
export function examReadiness(
  level: JlptLevel,
  { progress, vocabKnowledge }: Pick<UserState, 'progress' | 'vocabKnowledge'>,
  other: GrammarAppReadiness | null,
): ExamReadiness {
  const included = (l: KanjiLevel) => l === 'N5' || l === level;
  const kanjiList = KANJI_LIST.filter((k) => included(k.level));
  const words = SHARED_VOCAB_LIST.filter((v) => included(v.level));
  const kanji = { done: kanjiList.filter((k) => isKanjiLearned(progress[k.char])).length, total: kanjiList.length };
  const vocab = { done: words.filter((v) => isVocabKnown(vocabKnowledge, v.jp)).length, total: words.length };
  const shares = other?.[level] ?? { grammar: 0, reading: 0, listening: 0 };
  const sum =
    (kanji.done / kanji.total) * WEIGHTS.kanji +
    (vocab.done / vocab.total) * WEIGHTS.vocab +
    shares.grammar * WEIGHTS.grammar +
    shares.reading * WEIGHTS.reading +
    shares.listening * WEIGHTS.listening;
  return { percent: toPercent(sum), kanji, vocab };
}

/** After a reset the shares are still the old ones until the Bunpou-Trainer was opened again. */
export function readinessSinceReset(
  readiness: GrammarAppReadiness | null,
  resetAt: string | null | undefined,
): GrammarAppReadiness | null {
  if (!readiness || (resetAt ?? '') <= (readiness.resetAt ?? '')) return readiness;
  const none = { grammar: 0, reading: 0, listening: 0 };
  return { N5: none, N4: none, resetAt };
}

const CACHE_KEY = 'bunpou_readiness_cache';

export function parseGrammarAppReadiness(value: unknown): GrammarAppReadiness | null {
  const data = value as (Partial<Record<JlptLevel, Partial<GrammarAppShares>>> & { resetAt?: string | null }) | null | undefined;
  if (!data?.N5 || !data.N4) return null;
  const share = (x: unknown) => (typeof x === 'number' && x > 0 ? Math.min(1, x) : 0);
  const shares = (s: Partial<GrammarAppShares>) => ({
    grammar: share(s.grammar),
    reading: share(s.reading),
    listening: share(s.listening),
  });
  return { N5: shares(data.N5), N4: shares(data.N4), ...(data.resetAt ? { resetAt: data.resetAt } : {}) };
}

export function loadCachedGrammarAppReadiness(): GrammarAppReadiness | null {
  try {
    return parseGrammarAppReadiness(JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null'));
  } catch {
    return null;
  }
}

export function subscribeGrammarAppReadiness(
  uid: string,
  onChange: (readiness: GrammarAppReadiness | null) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid, 'apps', 'bunpou-trainer'),
    (snap) => {
      // Offline without a stored copy says nothing about the server.
      if (!snap.exists() && snap.metadata.fromCache) return;
      const readiness = parseGrammarAppReadiness(
        snap.exists() && snap.data().examReadiness
          ? { ...snap.data().examReadiness, resetAt: snap.data().resetAt }
          : null,
      );
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(readiness));
      } catch {
        // ignore storage errors
      }
      onChange(readiness);
    },
    (err) => console.warn('Readiness listener paused/offline:', err),
  );
}
