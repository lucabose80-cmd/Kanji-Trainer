import { VocabProgress } from '../types/kanji';

/**
 * Gemeinsamer Vokabelzähler von Kanji- und Bunpou-Trainer. Diese Datei ist in beiden Apps gleich, bis auf
 * `OWN_APP` und den Import; wird die Regel nur in einer App geändert, zählen sie verschieden.
 *
 * Jede App erhöht nur ihre eigene Zahl in `seen`, die Summe ist `exposures`. So geht auch dann nichts
 * verloren, wenn beide Apps ein Wort zählen, bevor sie voneinander gehört haben. Nachschlagen und
 * Abhaken beginnen den Zähler neu (`resetAt`), der spätere Neubeginn gilt für beide Apps.
 */
const OWN_APP: 'kanji' | 'bunpou' = 'kanji';

/** So oft ohne Nachschlagen gelesen, dann gilt ein Wort als gekonnt. */
export const KNOWN_AFTER = 3;

type CountedVocab = Required<VocabProgress>;

function restarted(before: number, lookups: number, now: string | null): CountedVocab {
  return {
    exposures: before,
    lookups,
    known: before >= KNOWN_AFTER,
    lastSeenAt: now,
    resetAt: now,
    // Immer alle drei Zahlen: Beim Speichern mit `merge: true` blieben fehlende Felder in der Cloud stehen.
    seen: { before, kanji: 0, bunpou: 0 },
  };
}

/** Einträge aus älteren App-Versionen haben keine Einzelzahlen; ihr ganzer Stand gilt ab `lastSeenAt`. */
function toCounted(p: VocabProgress | undefined): CountedVocab {
  if (!p) return restarted(0, 0, null);
  const { seen, resetAt } = p;
  if (seen && resetAt !== undefined && seen.before + seen.kanji + seen.bunpou === p.exposures) {
    return { ...p, seen, resetAt };
  }
  const exposures = p.known ? Math.max(p.exposures ?? 0, KNOWN_AFTER) : p.exposures ?? 0;
  // Ohne Zeitpunkt stammt die 1 nur aus der geteilten Liste „lernt gerade“, gelesen wurde nichts.
  const before = p.lastSeenAt || exposures >= KNOWN_AFTER ? exposures : 0;
  return restarted(before, p.lookups ?? 0, p.lastSeenAt ?? null);
}

export function countUnassisted(p: VocabProgress | undefined): VocabProgress {
  const prev = toCounted(p);
  const exposures = prev.exposures + 1;
  const known = prev.known || exposures >= KNOWN_AFTER;
  return {
    ...prev,
    exposures,
    known,
    lookups: known ? 0 : prev.lookups,
    lastSeenAt: new Date().toISOString(),
    seen: { ...prev.seen, [OWN_APP]: prev.seen[OWN_APP] + 1 },
  };
}

export function restartAfterLookup(p: VocabProgress | undefined): VocabProgress {
  return restarted(0, (p?.lookups ?? 0) + 1, new Date().toISOString());
}

export function restartManually(p: VocabProgress | undefined, known: boolean): VocabProgress {
  return restarted(known ? KNOWN_AFTER : 0, known ? 0 : p?.lookups ?? 0, new Date().toISOString());
}

/** Eintrag für ein Wort, von dem nur bekannt ist, dass die andere App es als gekonnt führt. */
export function knownFromList(): VocabProgress {
  return restarted(KNOWN_AFTER, 0, null);
}

/** Nach einem Zurücksetzen zählt nur, was danach gelesen wurde. */
export function dropVocabBefore(
  vocab: Record<string, VocabProgress>,
  resetAt: string,
): Record<string, VocabProgress> {
  return Object.fromEntries(Object.entries(vocab).filter(([, e]) => (e?.lastSeenAt ?? '') > resetAt));
}

function later(a: string | null, b: string | null): string | null {
  return (a ?? '') >= (b ?? '') ? a : b;
}

/** Führt zwei Stände desselben Worts zusammen; Reihenfolge und Wiederholung ändern das Ergebnis nicht. */
export function mergeVocabEntry(l: VocabProgress, r: VocabProgress): VocabProgress {
  if (isSameEntry(l, r)) return l;
  const a = toCounted(l);
  const b = toCounted(r);
  let merged: CountedVocab;
  if ((a.resetAt ?? '') !== (b.resetAt ?? '')) {
    merged = (a.resetAt ?? '') > (b.resetAt ?? '') ? a : b;
  } else {
    const seen = {
      before: Math.max(a.seen.before, b.seen.before),
      kanji: Math.max(a.seen.kanji, b.seen.kanji),
      bunpou: Math.max(a.seen.bunpou, b.seen.bunpou),
    };
    const exposures = seen.before + seen.kanji + seen.bunpou;
    const known = a.known || b.known || exposures >= KNOWN_AFTER;
    merged = {
      exposures,
      known,
      lookups: known ? 0 : Math.max(a.lookups, b.lookups),
      lastSeenAt: later(a.lastSeenAt, b.lastSeenAt),
      resetAt: a.resetAt,
      seen,
    };
  }
  return isSameEntry(l, merged) ? l : merged;
}

function isSameEntry(l: VocabProgress, m: VocabProgress): boolean {
  return (
    l.exposures === m.exposures &&
    l.lookups === m.lookups &&
    l.known === m.known &&
    l.lastSeenAt === m.lastSeenAt &&
    l.resetAt === m.resetAt &&
    l.seen?.before === m.seen?.before &&
    l.seen?.kanji === m.seen?.kanji &&
    l.seen?.bunpou === m.seen?.bunpou
  );
}
