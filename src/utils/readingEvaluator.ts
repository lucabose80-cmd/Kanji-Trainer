import { OTHER_VALID_READINGS } from '../data/otherReadings';
import { KanjiEntry, KanjiWord } from '../types/kanji';
import { finalizeRomaji, katakanaToHiragana } from './romajiToKana';
import { explainSoundForm, isSoundForm } from './soundChange';

export function normalizeReading(r: string): string {
  return katakanaToHiragana(finalizeRomaji(r.trim())).replace(/[()（）・\-\s]/g, '');
}

/** Ebenfalls korrekte Lesungen neben der im Datensatz hinterlegten Hauptlesung. */
export const ALTERNATIVE_WORD_READINGS: Record<string, string[]> = {
  明日: ['あす'],
  家: ['うち'],
  私: ['わたくし'],
  日本: ['にっぽん'],
  良い: ['いい'],
  何: ['なん'],
  皆: ['みんな'],
  空く: ['あく'],
  退く: ['のく'],
  十: ['とお'],
  開く: ['ひらく'],
  四分: ['よんふん'],
  八分: ['はちふん'],
  八本: ['はちほん'],
  三階: ['さんかい'],
  八階: ['はちかい'],
  何階: ['なんかい'],
};

/**
 * Weitere Lesungen, die für ein allein stehendes Wort ebenfalls stimmen. Im Wort-Quiz steht die Bedeutung erst
 * nach der Antwort da; in Lesetexten entscheidet der Satz, dort gelten sie nicht.
 */
const STANDALONE_WORD_READINGS: Record<string, string[]> = {
  一日: ['ついたち'],
  十分: ['じゅうぶん'],
  今日: ['こんにち'],
  明日: ['みょうにち'],
  昨日: ['さくじつ'],
  間: ['ま'],
  私: ['あたし'],
  上る: ['あがる'],
  下る: ['さがる'],
  行く: ['ゆく'],
  入る: ['いる'],
  止める: ['やめる'],
  言う: ['ゆう'],
  音: ['ね'],
  空: ['から'],
  市: ['いち'],
  他: ['た'],
  角: ['つの', 'すみ'],
  辛い: ['つらい'],
  紅葉: ['もみじ'],
  工場: ['こうば'],
  退く: ['しりぞく'],
  得る: ['うる'],
  解く: ['ほどく'],
  弾く: ['はじく'],
};

export function evaluateWordReading(
  word: KanjiWord,
  input: string,
): { ok: boolean; msg: string } {
  // 十 wird vor einem Zählwort じゅっ oder じっ gelesen.
  const accepted = [
    word.reading,
    word.reading.replace('じゅっ', 'じっ'),
    ...(ALTERNATIVE_WORD_READINGS[word.jp] ?? []),
    ...(STANDALONE_WORD_READINGS[word.jp] ?? []),
  ].map(normalizeReading);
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

/**
 * Prüft frei geschriebene Lesungen, ohne Kun und On zu unterscheiden. Reihenfolge und Kana-Art sind egal,
 * die Endung in Klammern darf fehlen. Jede Eingabe deckt genau eine Lesung ab.
 * `found` sind die Lesungen, die schon aus früheren Eingaben feststehen. Sie noch einmal zu schreiben ist kein Fehler.
 */
export function evaluateWrittenReadings(
  kanji: KanjiEntry,
  input: string,
  found: string[] = [],
): ReturnType<typeof evaluateAllReadings> & { found: string[]; note: string } {
  const entries = [
    ...new Set(input.split(/[\s、，,・･;；/／。]+/).map(normalizeReading).filter(Boolean)),
  ];
  const open = new Set(getAllKanjiReadings(kanji).filter((r) => !found.includes(r)));
  const matched = [...found];
  const withoutEnding = (r: string) => r.replace(/\(.*?\)/g, '');
  const repeated: string[] = [];
  const take = (entry: string, toForm: (reading: string) => string): boolean => {
    const hit = [...open].find((r) => normalizeReading(toForm(r)) === entry);
    if (!hit) return false;
    open.delete(hit);
    matched.push(hit);
    return true;
  };

  // Erst vollständige Lesungen zuordnen, damit z. B. うた nicht als Stamm von うた(う) verbraucht wird
  const unmatched = entries
    .filter((e) => !take(e, (r) => r))
    .filter((e) => {
      if (!found.some((r) => [r, withoutEnding(r)].map(normalizeReading).includes(e))) return true;
      repeated.push(e);
      return false;
    })
    .filter((e) => !take(e, withoutEnding));
  // Gültige, aber nicht abgefragte Lesungen sind kein Fehler
  const changed = unmatched.filter((e) => isSoundForm(kanji.char, e));
  const other = unmatched.filter((e) => !changed.includes(e) && OTHER_VALID_READINGS[kanji.char]?.includes(e));
  const wrong = unmatched.filter((e) => !changed.includes(e) && !other.includes(e));
  const explained = changed.map((e) => explainSoundForm(kanji.char, e)).filter(Boolean).join(' ');
  const note = [
    explained && `${explained} Gefragt sind nur die Grundlesungen.`,
    ...other.map((e) => `${e} gibt es auch, ist hier aber nicht gefragt.`),
    ...repeated.map((e) => `${e} hast du schon.`),
  ]
    .filter(Boolean)
    .join(' ');

  return {
    ...evaluateAllReadings(kanji, [...matched, ...wrong]),
    found: matched,
    note,
  };
}
