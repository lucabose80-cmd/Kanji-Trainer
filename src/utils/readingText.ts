import { getKanjiByChar } from '../data';
import { KanjiReadingPassage } from '../data/readingBank';
import { KanjiProgress } from '../types/kanji';
import { getKanjiProgress, isKanjiLearned, isKanjiStarted } from './kanjiSession';
import { ALTERNATIVE_WORD_READINGS, normalizeReading } from './readingEvaluator';
import { KANJI_VOCAB_LIST } from './vocabSync';

/** So viele Kanji eines Lesetexts dürfen noch unsicher sein. */
export const MAX_UNSURE_KANJI = 2;
const MAX_QUESTIONS = 5;

const KANJI = /[\u4e00-\u9faf]/;
const RUBY = /([\u4e00-\u9faf々]+)\[([^\]]+)\]/g;

interface Segment {
  text: string;
  reading?: string;
}

export interface ReadingWord {
  jp: string;
  reading: string;
  de: string;
}

export interface ReadingToken extends Segment {
  /** Steht in Hiragana im Text, weil sonst zu viele unsichere Kanji vorkämen. */
  inKana: boolean;
  unsure: boolean;
  word?: ReadingWord;
}

export interface ReadingExercise {
  passage: KanjiReadingPassage;
  title: ReadingToken[];
  tokens: ReadingToken[];
  /** Noch nicht gelernte Kanji, die im Text stehen. */
  unsureKanji: string[];
  /** Stellen in `tokens`, deren Lesung abgefragt wird. */
  questions: number[];
}

export function stripRuby(ruby: string): string {
  return ruby.replace(/\[[^\]]*\]/g, '');
}

function parseRuby(ruby: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  for (const match of ruby.matchAll(RUBY)) {
    if (match.index > last) segments.push({ text: ruby.slice(last, match.index) });
    segments.push({ text: match[1], reading: match[2] });
    last = match.index + match[0].length;
  }
  if (last < ruby.length) segments.push({ text: ruby.slice(last) });
  return segments;
}

function kanjiOf(text: string): string[] {
  return [...new Set(text)].filter((ch) => KANJI.test(ch));
}

function isAskable(text: string, progress: Record<string, KanjiProgress>): boolean {
  return kanjiOf(text).every((ch) => isKanjiStarted(progress[ch]));
}

export interface TextFit {
  /** Unsichere Kanji, die stehen bleiben; alle Wörter mit weiteren unsicheren Kanji kommen in Hiragana. */
  kept: string[];
  hiddenWords: number;
  shownWords: number;
  /** Wörter, deren Kanji alle schon einmal dran waren; nur nach ihnen wird gefragt. */
  askableWords: number;
}

/** Prüft, wie gut ein Text zum Lernstand passt. `hiddenWords === 0` heißt: passt, wie er ist. */
export function fitTextToProgress(ruby: string, progress: Record<string, KanjiProgress>): TextFit {
  const missing = (s: Segment) => kanjiOf(s.text).filter((ch) => !isKanjiLearned(progress[ch]));
  const words = parseRuby(ruby).filter((s) => s.reading);
  const stage = (chars: string[]) => Math.min(...chars.map((ch) => getKanjiProgress(progress, ch).srsStage));
  const kept = new Set<string>();
  words
    .map(missing)
    .filter((chars) => chars.length > 0 && chars.every((ch) => getKanjiByChar(ch)))
    // Zuerst die Kanji, die schon am weitesten geübt sind.
    .sort((a, b) => stage(b) - stage(a) || a.length - b.length)
    .forEach((chars) => {
      const next = new Set([...kept, ...chars]);
      if (next.size <= MAX_UNSURE_KANJI) chars.forEach((ch) => kept.add(ch));
    });
  const hiddenWords = words.filter((s) => missing(s).some((ch) => !kept.has(ch))).length;
  const askable = new Set(words.filter((s) => isAskable(s.text, progress)).map((s) => `${s.text}|${s.reading}`));
  return { kept: [...kept], hiddenWords, shownWords: words.length - hiddenWords, askableWords: askable.size };
}

/** Muster aus der Grammatik, die auch in der Vokabelliste stehen; 前に heißt im Text meist nicht „bevor“. */
const GRAMMAR_WORDS = new Set(['前に', '後で', 'つもり', 'ください', 'なさる', 'くださる', 'いただく', 'みたい', 'そうだ', 'ようだ', 'できる', 'ばかり']);

/** Wörter der Lesetexte, die nicht in der gemeinsamen Vokabelliste stehen: nur zum Nachschlagen. */
const EXTRA_WORDS: ReadingWord[] = [
  { jp: '六時', reading: 'ろくじ', de: '6 Uhr' },
  { jp: '七時', reading: 'しちじ', de: '7 Uhr' },
  { jp: '八時', reading: 'はちじ', de: '8 Uhr' },
  { jp: '三時', reading: 'さんじ', de: '3 Uhr' },
  { jp: '十時', reading: 'じゅうじ', de: '10 Uhr' },
  { jp: '十二時', reading: 'じゅうにじ', de: '12 Uhr' },
  { jp: '十五分', reading: 'じゅうごふん', de: '15 Minuten' },
  { jp: '二十分', reading: 'にじゅっぷん', de: '20 Minuten' },
  { jp: '三十分', reading: 'さんじゅっぷん', de: '30 Minuten' },
  { jp: '千円', reading: 'せんえん', de: '1.000 Yen' },
  { jp: '二千円', reading: 'にせんえん', de: '2.000 Yen' },
  { jp: '三千円', reading: 'さんぜんえん', de: '3.000 Yen' },
  { jp: '二百円', reading: 'にひゃくえん', de: '200 Yen' },
  { jp: '百五十円', reading: 'ひゃくごじゅうえん', de: '150 Yen' },
  { jp: '三人', reading: 'さんにん', de: 'drei Personen' },
  { jp: '四人', reading: 'よにん', de: 'vier Personen' },
  { jp: '五人', reading: 'ごにん', de: 'fünf Personen' },
  { jp: '十五人', reading: 'じゅうごにん', de: '15 Personen' },
  { jp: '二十人', reading: 'にじゅうにん', de: '20 Personen' },
  { jp: '三十人', reading: 'さんじゅうにん', de: '30 Personen' },
  { jp: '一月', reading: 'いちがつ', de: 'Januar' },
  { jp: '一年', reading: 'いちねん', de: 'ein Jahr' },
  { jp: '三年', reading: 'さんねん', de: 'drei Jahre' },
  { jp: '五年', reading: 'ごねん', de: 'fünf Jahre' },
  { jp: '二本', reading: 'にほん', de: 'zwei Flaschen' },
  { jp: '二冊', reading: 'にさつ', de: 'zwei Bücher' },
  { jp: '二杯', reading: 'にはい', de: 'zwei Gläser' },
  { jp: '春休み', reading: 'はるやすみ', de: 'Frühlingsferien' },
  { jp: '友だち', reading: 'ともだち', de: 'Freund' },
  { jp: '駅前', reading: 'えきまえ', de: 'am Bahnhof' },
  { jp: '店長', reading: 'てんちょう', de: 'Filialleiter' },
  { jp: '作り方', reading: 'つくりかた', de: 'Zubereitung' },
  { jp: '神戸', reading: 'こうべ', de: 'Kobe' },
  { jp: '山田', reading: 'やまだ', de: 'Yamada (Name)' },
  { jp: '中川', reading: 'なかがわ', de: 'Nakagawa (Name)' },
];

interface DictionaryEntry extends ReadingWord {
  /** Unveränderlicher Teil in beiden Schreibweisen, damit 開く (あく) nicht als 開ける gilt. */
  stem: string;
  stemReading: string;
}

const DICTIONARY: DictionaryEntry[] = [...EXTRA_WORDS, ...KANJI_VOCAB_LIST]
  .map(({ jp, reading, de }) => {
    const cut = jp.endsWith('する') && jp.length > 2 ? 2 : KANJI.test(jp) && /[うくぐすつぬぶむるい]$/.test(jp) ? 1 : 0;
    return { jp, reading, de, stem: jp.slice(0, jp.length - cut), stemReading: reading.slice(0, reading.length - cut) };
  })
  // Kurze Kana-Wörter stecken zufällig in anderen Wörtern.
  .filter((e) => !GRAMMAR_WORDS.has(e.jp) && (KANJI.test(e.jp) ? KANJI.test(e.stem) : e.jp.length >= 3))
  .sort((a, b) => b.stem.length - a.stem.length || a.jp.length - b.jp.length);

/** Mögliche Fortsetzungen nach dem Stamm, je nach letzter Silbe der Wörterbuchform. */
const ENDINGS: Record<string, RegExp> = {
  う: /^[わいうえおっ]/,
  く: /^[かきくけこいっ]/,
  ぐ: /^[がぎぐげごい]/,
  す: /^[さしすせそ]/,
  つ: /^[たちつてとっ]/,
  ぬ: /^[なにぬねのん]/,
  ぶ: /^[ばびぶべぼん]/,
  む: /^[まみむめもん]/,
  る: /^[らりるれろっ]|^(た|て|ま|な|よ|さ|す|に|そ|や|が|ば|ず)/,
  い: /^(い|く|か|け|そ|す|さ)/,
};

/** Lesung der ersten `length` Zeichen, oder nichts, wenn dort ein Kanji-Wort zerschnitten würde. */
function readingOfStart(segments: Segment[], length: number): string | undefined {
  let reading = '';
  let left = length;
  for (const s of segments) {
    if (left <= 0) break;
    if (s.reading && s.text.length > left) return undefined;
    reading += s.reading ?? s.text.slice(0, left);
    left -= s.text.length;
  }
  return reading;
}

function matchesEntry(e: DictionaryEntry, plain: string, segments: Segment[]): boolean {
  if (!plain.startsWith(e.stem)) return false;
  // 行かない|つもり ist nicht いつも.
  if (e.jp === 'いつも' && plain.startsWith('いつもり')) return false;
  const reading = readingOfStart(segments, e.stem.length);
  if (KANJI.test(e.jp) && reading !== e.stemReading && !(e.jp === '来る' && /^[きこ]$/.test(reading ?? ''))) return false;
  if (e.stem === e.jp) return true;
  const rest = plain.slice(e.stem.length);
  return e.jp.endsWith('する') && e.jp.length > 2
    ? /^(する|し|さ|せ|でき)/.test(rest)
    : ENDINGS[e.jp.slice(-1)]?.test(rest) ?? false;
}

/** Zerlegt einen Text in Wörter aus der Vokabelliste und alles dazwischen. */
function splitWords(ruby: string): (Segment & { word?: ReadingWord })[] {
  const queue = parseRuby(ruby);
  const out: (Segment & { word?: ReadingWord })[] = [];
  let loose = '';
  const flush = () => {
    if (loose) out.push({ text: loose });
    loose = '';
  };
  while (queue.length > 0) {
    const plain = queue.map((s) => s.text).join('');
    const hit = DICTIONARY.find((e) => matchesEntry(e, plain, queue));
    if (!hit) {
      const first = queue[0];
      if (first.reading) {
        flush();
        out.push(first);
        queue.shift();
      } else {
        loose += first.text[0];
        if (first.text.length > 1) queue[0] = { text: first.text.slice(1) };
        else queue.shift();
      }
      continue;
    }
    flush();
    const word: ReadingWord = { jp: hit.jp, reading: hit.reading, de: hit.de };
    let left = hit.stem.length;
    while (left > 0 && queue.length > 0) {
      const first = queue[0];
      if (first.reading || first.text.length <= left) {
        out.push({ ...first, word });
        left -= first.text.length;
        queue.shift();
      } else {
        out.push({ text: first.text.slice(0, left), word });
        queue[0] = { text: first.text.slice(left) };
        left = 0;
      }
    }
  }
  flush();
  return out;
}

function toTokens(ruby: string, progress: Record<string, KanjiProgress>, kept: string[]): ReadingToken[] {
  return splitWords(ruby).map((s) => {
    const missing = s.reading ? kanjiOf(s.text).filter((ch) => !isKanjiLearned(progress[ch])) : [];
    const inKana = missing.some((ch) => !kept.includes(ch));
    return { ...s, inKana, unsure: !inKana && missing.length > 0 };
  });
}

/** Bereitet einen Text für den Lernstand vor und wählt die Lesungen aus, nach denen gefragt wird. */
export function buildReadingExercise(
  passage: KanjiReadingPassage,
  progress: Record<string, KanjiProgress>,
): ReadingExercise {
  const { kept } = fitTextToProgress(passage.textJp, progress);
  const tokens = toTokens(passage.textJp, progress, kept);
  const lastPracticed = (t: ReadingToken) =>
    kanjiOf(t.text).map((ch) => getKanjiProgress(progress, ch).lastPracticedAt ?? '').sort()[0] ?? '';
  const asked = new Set<string>();
  const questions = tokens
    .map((t, index) => ({ t, index }))
    .filter(({ t }) => {
      const key = `${t.text}|${t.reading}`;
      if (!t.reading || t.inKana || !isAskable(t.text, progress) || asked.has(key)) return false;
      asked.add(key);
      return true;
    })
    // Unsichere Kanji zuerst, danach die am längsten nicht geübten.
    .sort((a, b) => Number(b.t.unsure) - Number(a.t.unsure) || lastPracticed(a.t).localeCompare(lastPracticed(b.t)))
    .slice(0, MAX_QUESTIONS)
    .map(({ index }) => index)
    .sort((a, b) => a - b);
  return { passage, title: toTokens(passage.title, progress, kept), tokens, unsureKanji: kept, questions };
}

/** Prüft die Lesung an dieser Stelle. Wer die Endung mitschreibt (おき für 起 in 起きます), liegt auch richtig. */
export function checkTokenReading(tokens: ReadingToken[], index: number, input: string): boolean {
  const { text, reading } = tokens[index];
  const answer = normalizeReading(input);
  if (!reading || !answer) return false;
  const rest = normalizeReading(tokens.slice(index + 1).map((t) => t.reading ?? t.text).join('').split(/[、。]/)[0]);
  return [reading, reading.replace('じゅっ', 'じっ'), ...(ALTERNATIVE_WORD_READINGS[text] ?? [])]
    .map(normalizeReading)
    .some((r) => answer.startsWith(r) && (r + rest).startsWith(answer));
}

/** Wörter, die in der gemeinsamen Vokabelliste stehen und im Text angetippt werden können. */
export function countableWords(tokens: ReadingToken[]): string[] {
  const extra = new Set(EXTRA_WORDS.map((w) => w.jp));
  return [...new Set(tokens.flatMap((t) => (t.word && !extra.has(t.word.jp) ? [t.word.jp] : [])))];
}
