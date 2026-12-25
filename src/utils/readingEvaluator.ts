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

export function evaluateWordReading(
  word: KanjiWord,
  input: string,
): { ok: boolean; msg: string } {
  const ok = normalizeReading(input) === normalizeReading(word.reading);
  return {
    ok,
    msg: ok
      ? 'Genau richtig gelesen!'
      : `Richtige Lesung: ${word.jp} = ${word.reading} (${word.de})`,
  };
}
