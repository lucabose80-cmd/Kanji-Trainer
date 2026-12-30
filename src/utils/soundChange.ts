import { getKanjiByChar } from '../data';
import { OTHER_VALID_READINGS } from '../data/otherReadings';
import { SHARED_VOCAB_LIST } from '../data/sharedVocab';
import { SOUND_FORMS } from '../data/soundForms';
import { KanjiWord } from '../types/kanji';
import { katakanaToHiragana } from './romajiToKana';

const VOICED: Record<string, string> = Object.fromEntries(
  [...'かがきぎくぐけげこごさざしじすずせぜそぞただちぢつづてでとどはばひびふぶへべほぼ'].flatMap((kana, i, all) =>
    i % 2 === 0 ? [[kana, all[i + 1]]] : [],
  ),
);
const HALF_VOICED: Record<string, string> = { は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ' };

export interface SoundChange {
  char: string;
  /** Grundlesung und Lesung im Wort, beide in Hiragana. */
  from: string;
  to: string;
}

interface Form {
  from: string;
  to: string;
}

const formsByChar = new Map<string, Form[]>();

/** Grundlesungen eines Kanji und alle Formen, die daraus in einer Zusammensetzung werden können. */
function getForms(char: string): Form[] {
  const cached = formsByChar.get(char);
  if (cached) return cached;
  const kanji = getKanjiByChar(char);
  const forms: Form[] = [];
  const add = (from: string, to: string) => {
    if (!forms.some((f) => f.to === to)) forms.push({ from, to });
  };
  if (kanji) {
    const on = kanji.onyomi.map((r) => katakanaToHiragana(r).replace(/\(.*?\)/g, ''));
    const kun = kanji.kunyomi.flatMap((r) => [r.replace(/\(.*?\)/g, ''), r.replace(/[()]/g, '')]);
    for (const r of [...on, ...kun]) add(r, r);
    const changed = (from: string, base: string) => {
      const rest = base.slice(1);
      if (VOICED[base[0]]) add(from, VOICED[base[0]] + rest);
      if (HALF_VOICED[base[0]]) add(from, HALF_VOICED[base[0]] + rest);
    };
    for (const r of [...on, ...kun]) changed(r, r);
    for (const r of on) {
      const short = char === '十' ? 'じゅっ' : /.[つちくき]$/.test(r) ? `${r.slice(0, -1)}っ` : undefined;
      if (!short) continue;
      add(r, short);
      changed(r, short);
    }
    for (const r of OTHER_VALID_READINGS[char] ?? []) add(r, r);
  }
  formsByChar.set(char, forms);
  return forms;
}

function fits(form: Form, before: string, after: string): boolean {
  const { from, to } = form;
  if (from === to) return true;
  if (to[0] !== from[0] && !before) return false;
  if (Object.values(HALF_VOICED).includes(to[0]) && to[0] !== from[0] && !/[んっ]$/.test(before)) return false;
  return !to.endsWith('っ') || from.endsWith('っ') || /^[かきくけこさしすせそたちつてとぱぴぷぺぽ]/.test(after);
}

/** Wo weicht die Lesung in einem Wort von den Grundlesungen ab? `undefined`, wenn sie sich nicht auf die Kanji verteilen lässt (今日 = きょう). */
export function findSoundChanges(jp: string, reading: string): SoundChange[] | undefined {
  const text = [...jp].map((ch, i, all) => (ch === '々' ? all[i - 1] : ch));
  let best: SoundChange[] | undefined;
  const walk = (i: number, at: number, changes: SoundChange[]) => {
    if (best && changes.length >= best.length) return;
    if (i === text.length) {
      if (at === reading.length) best = changes;
      return;
    }
    const kana = katakanaToHiragana(text[i]);
    if (/[ぁ-んー]/.test(kana)) {
      if (reading[at] === kana) walk(i + 1, at + 1, changes);
      return;
    }
    for (const form of getForms(text[i])) {
      if (!reading.startsWith(form.to, at)) continue;
      if (!fits(form, reading.slice(0, at), reading.slice(at + form.to.length))) continue;
      const { from, to } = form;
      walk(i + 1, at + to.length, from === to ? changes : [...changes, { char: text[i], from, to }]);
    }
  };
  walk(0, 0, []);
  return best;
}

/** „百 ひゃく → びゃく“ für jede veränderte Stelle, sonst nichts. */
export function describeSoundChanges(jp: string, reading: string): string {
  return (findSoundChanges(jp, reading) ?? []).map((c) => `${c.char} ${c.from} → ${c.to}`).join('、');
}

/** Häufige Zählwörter mit Lautwechsel, nur als Beispiele; sie stehen nicht in der gemeinsamen Vokabelliste. */
const COUNTER_EXAMPLES: KanjiWord[] = (
  [
    ['三百', 'さんびゃく', 'dreihundert'],
    ['六百', 'ろっぴゃく', 'sechshundert'],
    ['八百', 'はっぴゃく', 'achthundert'],
    ['三千', 'さんぜん', 'dreitausend'],
    ['三本', 'さんぼん', 'drei lange Dinge / Flaschen'],
    ['一本', 'いっぽん', 'ein langes Ding / eine Flasche'],
    ['三分', 'さんぷん', 'drei Minuten'],
    ['三匹', 'さんびき', 'drei kleine Tiere'],
    ['一匹', 'いっぴき', 'ein kleines Tier'],
    ['三杯', 'さんばい', 'drei Gläser / Tassen'],
    ['一杯', 'いっぱい', 'ein Glas / eine Tasse'],
    ['三階', 'さんがい', '2. Stock'],
    ['三軒', 'さんげん', 'drei Häuser'],
    ['人々', 'ひとびと', 'Leute'],
    ['国々', 'くにぐに', 'Länder'],
  ] as const
).map(([jp, reading, de]) => ({ jp, reading, de }));

/** Hier geben die Kanji nur den Klang wieder, ein Lautwechsel ist es nicht. */
const NOT_AN_EXAMPLE = new Set(['素晴らしい']);

export interface SoundChangeExample extends SoundChange {
  word: KanjiWord;
}

let examplesByChar: Map<string, SoundChangeExample[]> | undefined;

function collectExamples(): Map<string, SoundChangeExample[]> {
  const map = new Map<string, SoundChangeExample[]>();
  for (const word of [...COUNTER_EXAMPLES, ...SHARED_VOCAB_LIST]) {
    if (NOT_AN_EXAMPLE.has(word.jp)) continue;
    for (const change of findSoundChanges(word.jp, word.reading) ?? []) {
      const list = map.get(change.char) ?? [];
      map.set(change.char, list);
      const same = list.findIndex((e) => e.to === change.to);
      // Ein Wort, das auf der Karte steht, erklärt den Lautwechsel am besten.
      const onCard = getKanjiByChar(change.char)?.words.some((w) => w.jp === word.jp);
      if (same < 0) list.push({ ...change, word });
      else if (onCard && !getKanjiByChar(change.char)?.words.some((w) => w.jp === list[same].word.jp)) {
        list[same] = { ...change, word };
      }
    }
  }
  return map;
}

/** Je veränderter Lesung eines Kanji ein Beispielwort. */
export function getSoundChangeExamples(char: string): SoundChangeExample[] {
  examplesByChar ??= collectExamples();
  return examplesByChar.get(char) ?? [];
}

/** Kommt diese Lesung nur durch Lautwechsel zustande und ist belegt? Dann ist sie kein Fehler. */
export function isSoundForm(char: string, reading: string): boolean {
  return (
    (SOUND_FORMS[char]?.split(' ').includes(reading) ?? false) ||
    getSoundChangeExamples(char).some((e) => e.to === reading)
  );
}

/** Alle denkbaren veränderten Formen: Sie taugen nicht als falsche Antwort zum Auswählen. */
export function getPossibleSoundForms(char: string): string[] {
  return getForms(char).map((f) => f.to);
}

/** Erklärt eine mitgeschriebene veränderte Lesung. */
export function explainSoundForm(char: string, reading: string): string {
  const example = getSoundChangeExamples(char).find((e) => e.to === reading);
  const from = example?.from ?? getForms(char).find((f) => f.to === reading && f.from !== f.to)?.from;
  if (!from) return '';
  const where = example ? `, etwa in ${example.word.jp} (${example.word.reading})` : ' in manchen Zusammensetzungen';
  return `${reading} ist ${from} mit Lautwechsel${where}.`;
}
