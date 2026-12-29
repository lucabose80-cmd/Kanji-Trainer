import { describe, expect, it, vi } from 'vitest';
import { VocabProgress } from '../../types/kanji';

vi.mock('../../firebase', () => ({ db: {} }));

const { isVocabKnown, mergeVocabKnowledge, recordVocabLookup, recordVocabUnassistedExposure } = await import('../vocabSync');

type Vocab = Record<string, VocabProgress>;

const read = (map: Vocab, times = 1): Vocab =>
  Array.from({ length: times }).reduce<Vocab>((m) => recordVocabUnassistedExposure(m, ['水']), map);

/** Was die andere App speichert: dieselben Zahlen, aber unter ihrem Namen gezählt. */
const byOtherApp = (map: Vocab): Vocab =>
  Object.fromEntries(
    Object.entries(map).map(([key, p]) => [
      key,
      { ...p, seen: { before: p.seen!.before, kanji: p.seen!.bunpou, bunpou: p.seen!.kanji } },
    ]),
  );

const at = <T>(time: string, run: () => T): T => {
  vi.useFakeTimers({ now: new Date(time) });
  try {
    return run();
  } finally {
    vi.useRealTimers();
  }
};

describe('gemeinsamer Vokabelzähler beider Apps', () => {
  it('zählt zusammen, auch wenn beide Apps gelesen haben, bevor sie voneinander wissen', () => {
    const here = read({}, 1);
    const there = byOtherApp(read({}, 2));
    expect(isVocabKnown(here, '水')).toBe(false);
    expect(isVocabKnown(there, '水')).toBe(false);

    const merged = mergeVocabKnowledge(here, there);
    expect(merged.水).toMatchObject({ exposures: 3, known: true });
    expect(mergeVocabKnowledge(there, here)).toEqual(merged);
    // Dieselben Daten noch einmal zu empfangen zählt nicht doppelt.
    expect(mergeVocabKnowledge(merged, there)).toBe(merged);
    expect(mergeVocabKnowledge(merged, here)).toBe(merged);
  });

  it('beginnt in beiden Apps neu, wenn in einer nachgeschlagen wird', () => {
    const synced = at('2026-01-01T10:00:00Z', () => mergeVocabKnowledge(read({}, 1), byOtherApp(read({}, 1))));
    const lookedUp = at('2026-01-01T11:00:00Z', () => recordVocabLookup(synced, '水'));
    const merged = mergeVocabKnowledge(synced, lookedUp);
    expect(merged.水).toMatchObject({ exposures: 0, known: false });
    const again = at('2026-01-01T12:00:00Z', () => read(merged, 2));
    expect(isVocabKnown(again, '水')).toBe(false);
    expect(isVocabKnown(at('2026-01-01T13:00:00Z', () => read(again)), '水')).toBe(true);
  });

  it('übernimmt Stände älterer App-Versionen, ohne etwas doppelt zu zählen', () => {
    const old: Vocab = { 水: { exposures: 2, lookups: 0, known: false, lastSeenAt: '2026-01-01T10:00:00.000Z' } };
    const here = read(old);
    expect(here.水).toMatchObject({ exposures: 3, known: true });
    expect(mergeVocabKnowledge(here, old)).toBe(here);
    expect(mergeVocabKnowledge(old, here).水).toEqual(here.水);
    // Aus der geteilten Liste „lernt gerade“ geraten, nie wirklich gelesen.
    const guessed: Vocab = { 水: { exposures: 1, lookups: 0, known: false, lastSeenAt: null } };
    expect(read(guessed).水.exposures).toBe(1);
  });
});
