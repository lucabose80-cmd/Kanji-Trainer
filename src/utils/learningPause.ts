/**
 * Erkennt lange Lernpausen am Verlauf. Diese Datei und `useCatchUp.ts` sind in Kanji-, Bunpou- und
 * Italiano-Trainer gleich.
 */

/** Ab so vielen Tagen ohne eine einzige Antwort bietet die App das Aufholen an. */
export const PAUSE_DAYS = 14;
/** So lange nach der Rückkehr bleibt das Angebot stehen. */
export const OFFER_DAYS = 30;

export interface LearningPause {
  /** Letzter Lerntag vor der Pause (JJJJ-MM-TT). */
  lastDay: string;
  /** Erster Lerntag danach; heute, solange noch nichts beantwortet wurde. */
  returnDay: string;
  days: number;
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** Jüngste lange Pause, die gerade endet oder vor höchstens `OFFER_DAYS` Tagen zu Ende ging. */
export function findLearningPause(
  history: Record<string, { answered: number }>,
  lastActiveDate: string | null,
  today: string,
): LearningPause | null {
  const active = Object.keys(history).filter((day) => history[day].answered > 0);
  if (lastActiveDate) active.push(lastActiveDate);
  const days = Array.from(new Set([...active, today]))
    .filter((day) => day <= today)
    .sort();
  for (let i = days.length - 1; i > 0; i -= 1) {
    const [lastDay, returnDay] = [days[i - 1], days[i]];
    if (daysBetween(returnDay, today) > OFFER_DAYS) return null;
    const gap = daysBetween(lastDay, returnDay);
    if (gap >= PAUSE_DAYS) return { lastDay, returnDay, days: gap };
  }
  return null;
}
