import { KanjiCategoryId, KanjiEntry, KanjiLevel } from '../types/kanji';
import { KANJI_EXTRA } from './kanjiExtra';
import { KANJI_BEYOND_N4, KANJI_N4 } from './kanjiN4';
import { KANJI_N5 } from './kanjiN5';

export interface KanjiCategory {
  id: KanjiCategoryId;
  labelDe: string;
  labelJp: string;
}

export const KANJI_CATEGORIES: KanjiCategory[] = [
  { id: 'basics', labelDe: 'Grundlagen & Zahlen', labelJp: '基本・数' },
  { id: 'time', labelDe: 'Zeit & Kalender', labelJp: '時間' },
  { id: 'nature', labelDe: 'Natur & Wetter', labelJp: '自然' },
  { id: 'people', labelDe: 'Menschen & Familie', labelJp: '人々' },
  { id: 'actions', labelDe: 'Handlungen & Verben', labelJp: '動詞' },
  { id: 'society', labelDe: 'Alltag & Gesellschaft', labelJp: '社会' },
];

export const KANJI_LEVELS: KanjiLevel[] = ['N5', 'N4', 'Extra'];

export const LEVEL_LABELS: Record<'all' | KanjiLevel, string> = {
  all: 'Alle',
  N5: 'N5',
  N4: 'N4',
  Extra: 'Zusatz',
};

const extraN5 = KANJI_EXTRA.filter((k) => k.level === 'N5').sort((a, b) => a.strokes - b.strokes);
const extraN4 = KANJI_EXTRA.filter((k) => k.level === 'N4').sort((a, b) => a.strokes - b.strokes);

const beyondN4 = [...KANJI_BEYOND_N4, ...KANJI_EXTRA.filter((k) => k.level === 'Extra')].sort(
  (a, b) => a.strokes - b.strokes,
);

export const KANJI_LIST: KanjiEntry[] = [...KANJI_N5, ...extraN5, ...KANJI_N4, ...extraN4, ...beyondN4];

export const KANJI_BY_CHAR = new Map<string, KanjiEntry>(
  KANJI_LIST.map((k) => [k.char, k]),
);

export function getKanjiByChar(char: string): KanjiEntry | undefined {
  return KANJI_BY_CHAR.get(char);
}
