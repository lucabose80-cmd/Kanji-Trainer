import { KANJI_LIST } from '../data';
import { JlptLevel, KanjiProgress, VocabProgress } from '../types/kanji';
import { isKanjiLearned } from './kanjiSession';
import { isVocabKnown } from './vocabSync';

export type TextFitTier = 'fit' | 'stretch' | 'hard';

export interface TextFitAssessment {
  tier: TextFitTier;
  labelDe: string;
  unknownCount: number;
}

export function getRecommendedKanjiLevel(
  progress: Record<string, KanjiProgress>,
): JlptLevel {
  const n5Learned = KANJI_LIST.filter(
    (k) => k.level === 'N5' && isKanjiLearned(progress[k.char]),
  ).length;
  return n5Learned < 35 ? 'N5' : 'N4';
}

export function assessKanjiTextFit(
  textRuby: string,
  itemLevel: JlptLevel,
  kanjiProgress: Record<string, KanjiProgress>,
  vocabKnowledge: Record<string, VocabProgress>,
): TextFitAssessment {
  const plain = textRuby.replace(/\[[^\]]*\]/g, '');
  const uniqueKanji = Array.from(new Set(plain.split('').filter((ch) => ch >= '\u4e00' && ch <= '\u9faf')));
  const unknownKanji = uniqueKanji.filter((ch) => !isKanjiLearned(kanjiProgress[ch])).length;
  const recommended = getRecommendedKanjiLevel(kanjiProgress);

  if (itemLevel === 'N4' && recommended === 'N5') {
    return { tier: 'hard', labelDe: 'Noch schwer · erst N5 üben', unknownCount: unknownKanji };
  }
  const knownVocabCount = Object.keys(vocabKnowledge).filter((k) => isVocabKnown(vocabKnowledge, k)).length;
  if (unknownKanji <= 4 || (knownVocabCount >= 50 && unknownKanji <= 6)) {
    return { tier: 'fit', labelDe: 'Passt gut', unknownCount: unknownKanji };
  }
  if (unknownKanji <= 8) {
    return { tier: 'stretch', labelDe: 'Leicht fordernd', unknownCount: unknownKanji };
  }
  return { tier: 'hard', labelDe: 'Noch schwer', unknownCount: unknownKanji };
}
