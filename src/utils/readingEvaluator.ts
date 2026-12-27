import { KanjiEntry, KanjiWord } from '../types/kanji';
import { finalizeRomaji, katakanaToHiragana } from './romajiToKana';

export function normalizeReading(r: string): string {
  return katakanaToHiragana(finalizeRomaji(r.trim())).replace(/[()（）・\-\s]/g, '');
}

export function evaluateMultiReading(
  kanji: KanjiEntry,
  kunInput: string,
  onInput: string,
): { ok: boolean; kunOk: boolean; onOk: boolean; msg: string } {
  const hasKun = kanji.kunyomi.length > 0;
  const hasOn = kanji.onyomi.length > 0;

  const kunCandidates = [
    ...kanji.kunyomi,
    ...kanji.kunyomi.map((k) => k.replace(/\(.*?\)/g, '')),
  ]
    .map(normalizeReading)
    .filter(Boolean);

  const onCandidates = kanji.onyomi.map(normalizeReading).filter(Boolean);

  const normKun = normalizeReading(kunInput);
  const normOn = normalizeReading(onInput);

  const kunOk = !hasKun || (normKun.length > 0 && kunCandidates.includes(normKun));
  const onOk = !hasOn || (normOn.length > 0 && onCandidates.includes(normOn));

  if (hasKun && hasOn) {
    if (kunOk && onOk) {
      return { ok: true, kunOk, onOk, msg: 'Perfekt! Kun- und On-Lesung sitzen.' };
    }
    if (kunOk) {
      return {
        ok: false,
        kunOk,
        onOk,
        msg: `Kun-Lesung stimmt, aber On-Lesung fehlt/falsch (On: ${kanji.onyomi.join('・')}).`,
      };
    }
    if (onOk) {
      return {
        ok: false,
        kunOk,
        onOk,
        msg: `On-Lesung stimmt, aber Kun-Lesung fehlt/falsch (Kun: ${kanji.kunyomi.join('・')}).`,
      };
    }
    return {
      ok: false,
      kunOk,
      onOk,
      msg: `Kun: ${kanji.kunyomi.join('・')} · On: ${kanji.onyomi.join('・')}`,
    };
  }

  if (hasOn) {
    return {
      ok: onOk,
      kunOk,
      onOk,
      msg: onOk ? 'Richtig gelesen!' : `On-Lesung: ${kanji.onyomi.join('・')}`,
    };
  }

  return {
    ok: kunOk,
    kunOk,
    onOk,
    msg: kunOk ? 'Richtig gelesen!' : `Kun-Lesung: ${kanji.kunyomi.join('・')}`,
  };
}

/** Ebenfalls korrekte Lesungen neben der im Datensatz hinterlegten Hauptlesung. */
const ALTERNATIVE_WORD_READINGS: Record<string, string[]> = {
  明日: ['あす'],
  家: ['うち'],
  私: ['わたくし'],
  日本: ['にっぽん'],
  良い: ['いい'],
  何: ['なん'],
  十: ['とお'],
  開く: ['ひらく'],
  十分: ['じっぷん'],
  十個: ['じっこ'],
};

export function evaluateWordReading(
  word: KanjiWord,
  input: string,
): { ok: boolean; msg: string } {
  const accepted = [word.reading, ...(ALTERNATIVE_WORD_READINGS[word.jp] ?? [])].map(normalizeReading);
  const ok = accepted.includes(normalizeReading(input));
  return {
    ok,
    msg: ok
      ? 'Genau richtig gelesen!'
      : `Richtige Lesung: ${word.jp} = ${word.reading} (${word.de})`,
  };
}

export function getAllKanjiReadings(kanji: KanjiEntry): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of [...kanji.kunyomi, ...kanji.onyomi]) {
    if (r && !seen.has(r)) {
      seen.add(r);
      out.push(r);
    }
  }
  return out;
}

export function evaluateAllReadings(
  kanji: KanjiEntry,
  selected: string[],
): { ok: boolean; missing: string[]; extra: string[]; msg: string } {
  const expected = getAllKanjiReadings(kanji);
  const expectedSet = new Set(expected);
  const selectedSet = new Set(selected);

  const missing = expected.filter((r) => !selectedSet.has(r));
  const extra = selected.filter((r) => !expectedSet.has(r));
  const ok = missing.length === 0 && extra.length === 0;

  if (ok) {
    return {
      ok: true,
      missing,
      extra,
      msg:
        expected.length === 1
          ? 'Richtig! Alle relevanten Lesungen erkannt.'
          : `Perfekt! Alle ${expected.length} relevanten Lesungen erkannt.`,
    };
  }

  const parts: string[] = [];
  if (missing.length > 0) parts.push(`Fehlt: ${missing.join('・')}`);
  if (extra.length > 0) parts.push(`Falsch: ${extra.join('・')}`);
  return {
    ok: false,
    missing,
    extra,
    msg: parts.join(' · '),
  };
}
