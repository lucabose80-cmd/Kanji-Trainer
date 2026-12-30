import { KanjiProgress } from '../types/kanji';
import { getWordStage } from '../utils/kanjiSession';
import { StageNote } from './StageNote';

/** Kanji-Stufe eines Worts im Vokabel-Quiz; bei mehreren Kanji zählt das unsicherste. */
export function WordStageNote({ word, progressMap }: { word: string; progressMap: Record<string, KanjiProgress> }) {
  const stage = getWordStage(word, progressMap);
  return stage === null ? null : <StageNote stage={stage} subject={`Kanji in ${word}`} />;
}
