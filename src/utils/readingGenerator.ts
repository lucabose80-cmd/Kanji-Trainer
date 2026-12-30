import { KANJI_READING_BANK, KanjiReadingPassage } from '../data/readingBank';
import { READING_TEMPLATES, ReadingTemplate } from '../data/readingTemplates';
import { JlptLevel, KanjiProgress } from '../types/kanji';
import { fitTextToProgress } from './readingText';

const CANDIDATES = 120;
/** Unter so vielen bekannten Kanji-Wörtern lohnt sich ein Text nicht, solange es bessere gibt. */
const MIN_SHOWN_WORDS = 4;

/** Feste Texte, die ohne Änderung zum Lernstand passen. */
export function getFittingPassages(
  levels: readonly JlptLevel[],
  progress: Record<string, KanjiProgress>,
): KanjiReadingPassage[] {
  return KANJI_READING_BANK.filter(
    (p) => levels.includes(p.level) && fitTextToProgress(p.textJp, progress).hiddenWords === 0,
  );
}

export function isGeneratedPassage(id: string): boolean {
  return id.startsWith('gen-');
}

/** Setzt eine Vorlage zusammen. */
export function fillTemplate(template: ReadingTemplate, rng: () => number): Omit<KanjiReadingPassage, 'id'> {
  const values = Object.fromEntries(
    Object.entries(template.slots).map(([key, options]) => [key, options[Math.floor(rng() * options.length)]]),
  );
  const fill = (text: string) => text.replace(/\{(\w+)\}/g, (_, key: string) => values[key]);
  return {
    level: template.level,
    title: fill(template.title),
    genreDe: template.genreDe,
    summaryDe: template.summaryDe,
    textJp: fill(template.text),
  };
}

/**
 * Erzeugt einen Lesetext zum Lernstand. Zuerst kommen Texte infrage, die höchstens zwei unsichere Kanji
 * haben. Gibt es (am Anfang) keinen, wird ein Text genommen, in dem möglichst wenig in Hiragana stehen muss.
 */
export function generateKanjiReading(
  levels: readonly JlptLevel[],
  progress: Record<string, KanjiProgress>,
  avoidTitle?: string,
  rng: () => number = Math.random,
): KanjiReadingPassage {
  const templates = READING_TEMPLATES.filter((t) => levels.includes(t.level));
  const candidates = Array.from({ length: CANDIDATES }, () => {
    const text = fillTemplate(templates[Math.floor(rng() * templates.length)], rng);
    return { text, fit: fitTextToProgress(text.textJp, progress) };
  }).filter((c) => c.text.title !== avoidTitle);

  let choice = candidates.filter(({ fit }) => fit.hiddenWords === 0 && fit.askableWords >= MIN_SHOWN_WORDS);
  if (choice.length === 0) {
    const shownShare = ({ fit }: (typeof candidates)[number]) => fit.shownWords / (fit.shownWords + fit.hiddenWords);
    // Erst genug Stellen, nach denen gefragt werden kann, dann möglichst wenig Hiragana.
    const enough = ({ fit }: (typeof candidates)[number]) => Math.min(fit.askableWords, MIN_SHOWN_WORDS);
    const best = Math.max(...candidates.map(enough));
    choice = candidates
      .filter((c) => enough(c) === best)
      .sort((a, b) => shownShare(b) - shownShare(a))
      .slice(0, 10);
  }
  const { text } = choice[Math.floor(rng() * choice.length)];
  return { ...text, id: `gen-kr-${Date.now()}-${Math.floor(rng() * 1e6)}`, genreDe: `Neu generiert · ${text.genreDe}` };
}
