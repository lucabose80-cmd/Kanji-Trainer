/**
 * Tage bis zur nächsten Abfrage auf Stufe 5. Jede fällige richtige Antwort nimmt den nächstgrößeren
 * Abstand, der letzte bleibt. Wer vor der Fälligkeit übt, behält den bisherigen Abstand.
 * `previousDays` ist der Abstand, der zuletzt galt; so braucht der Lernstand kein eigenes Feld dafür.
 */
export function getMasteredInterval(steps: number[], previousDays: number, wasDue: boolean): number {
  const last = steps[steps.length - 1];
  if (!wasDue) return Math.min(last, Math.max(steps[0], previousDays));
  // Etwas Luft, damit ein minimal verschobener Zeitpunkt nicht dieselbe Stufe noch einmal ergibt.
  return steps.find((days) => days > previousDays + 0.5) ?? last;
}
