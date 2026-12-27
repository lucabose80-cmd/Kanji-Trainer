import { KanjiReadingPassage } from '../data/readingBank';
import { JlptLevel } from '../types/kanji';

/** Liefert unabhängige Auswahlen, damit alle Textkombinationen vorkommen können. */
function createPicker(seed: number): <T>(arr: readonly T[]) => T {
  let state = seed >>> 0;
  return (arr) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return arr[((t ^ (t >>> 14)) >>> 0) % arr.length];
  };
}

function stripRuby(text: string): string {
  return text.replace(/\[[^\]]*\]/g, '');
}

function extractKanji(text: string): string[] {
  const set = new Set<string>();
  for (const ch of text) {
    if (ch >= '\u4e00' && ch <= '\u9faf') set.add(ch);
  }
  return Array.from(set).slice(0, 8);
}

export function generateKanjiReading(level: JlptLevel, seed: number): KanjiReadingPassage {
  const s = Math.abs(seed);
  const pick = createPicker(s);

  if (level === 'N5') {
    const wakes = [
      { jp: '六時[ろくじ]', de: '6 Uhr' },
      { jp: '七時[しちじ]', de: '7 Uhr' },
      { jp: '八時[はちじ]', de: '8 Uhr' },
    ];
    const drinks = [
      { jp: '水[みず]', de: 'Wasser' },
      { jp: 'お茶[ちゃ]', de: 'Tee' },
      { jp: '牛乳[ぎゅうにゅう]', de: 'Milch' },
    ];
    const places = [
      { jp: '学校[がっこう]', de: 'Zur Schule' },
      { jp: '図書館[としょかん]', de: 'In die Bibliothek' },
      { jp: '公園[こうえん]', de: 'In den Park' },
    ];
    const w = pick(wakes);
    const d = pick(drinks);
    const p = pick(places);
    const textJp = `わたしは毎朝[まいあさ]${w.jp}に起[お]きます。朝[あさ]ごはんの後[あと]で${d.jp}を飲[の]みます。それから電車[でんしゃ]で${p.jp}へ行[い]きます。`;
    return {
      id: `gen-kr-N5-${s}`,
      level: 'N5',
      title: `毎朝[まいあさ]の生活[せいかつ] #${(s % 99) + 1}`,
      genreDe: 'Neu generiert · Alltag',
      textJp,
      summaryDe: 'Ein neu generierter Kanji-Lesetext.',
      focusKanji: extractKanji(textJp),
      glossary: [
        { jp: '毎朝', reading: 'まいあさ', de: 'jeden Morgen' },
        { jp: '電車', reading: 'でんしゃ', de: 'Zug' },
      ],
      questions: [
        {
          id: `krgq-a-${s}`,
          questionDe: 'Um wie viel Uhr steht die Person auf?',
          choices: wakes.map((x) => x.de),
          answer: w.de,
          explanationDe: `Im Text steht: 「${stripRuby(w.jp)}に起きます」 (${w.de}).`,
        },
        {
          id: `krgq-b-${s}`,
          questionDe: 'Was trinkt sie nach dem Frühstück?',
          choices: drinks.map((x) => x.de),
          answer: d.de,
          explanationDe: `„${stripRuby(d.jp)}を飲みます“ (${d.de}).`,
        },
        {
          id: `krgq-c-${s}`,
          questionDe: 'Wohin fährt sie mit dem Zug?',
          choices: places.map((x) => x.de),
          answer: p.de,
          explanationDe: `„${stripRuby(p.jp)}へ行きます“ (${p.de}).`,
        },
      ],
    };
  }

  const cities = [
    { jp: '京都[きょうと]', de: 'Kyoto' },
    { jp: '大阪[おおさか]', de: 'Osaka' },
    { jp: '神戸[こうべ]', de: 'Kobe' },
  ];
  const plans = [
    { jp: '古[ふる]いお寺[てら]を見[み]る', de: 'Alte Tempel ansehen' },
    { jp: '写真[しゃしん]を撮[と]る', de: 'Fotos machen' },
    { jp: '有名[ゆうめい]な料理[りょうり]を食[た]べる', de: 'Berühmtes Essen probieren' },
  ];
  const whens = [
    { jp: '来週[らいしゅう]', de: 'Nächste Woche' },
    { jp: '来月[らいげつ]', de: 'Nächsten Monat' },
    { jp: '春休[はるやす]み', de: 'In den Frühlingsferien' },
  ];
  const c = pick(cities);
  const pl = pick(plans);
  const wh = pick(whens);
  const textJp = `${wh.jp}に${c.jp}へ旅行[りょこう]します。もう切符[きっぷ]を買[か]って、ホテルも予約[よやく]しました。${c.jp}で${pl.jp}予定[よてい]です。`;
  return {
    id: `gen-kr-N4-${s}`,
    level: 'N4',
    title: `旅行[りょこう]の予定[よてい] #${(s % 99) + 1}`,
    genreDe: 'Neu generiert · Reise',
    textJp,
    summaryDe: 'Neu generierter N4-Kanji-Text.',
    focusKanji: extractKanji(textJp),
    glossary: [
      { jp: '切符', reading: 'きっぷ', de: 'Fahrkarte' },
      { jp: '予約', reading: 'よやく', de: 'Reservierung' },
    ],
    questions: [
      {
        id: `krgq4-a-${s}`,
        questionDe: 'Wohin geht die Reise?',
        choices: cities.map((x) => x.de),
        answer: c.de,
        explanationDe: `„${stripRuby(c.jp)}へ旅行します“ (${c.de}).`,
      },
      {
        id: `krgq4-b-${s}`,
        questionDe: 'Wann findet die Reise statt?',
        choices: whens.map((x) => x.de),
        answer: wh.de,
        explanationDe: `„${stripRuby(wh.jp)}に“ (${wh.de}).`,
      },
      {
        id: `krgq4-c-${s}`,
        questionDe: 'Was ist dort geplant?',
        choices: plans.map((x) => x.de),
        answer: pl.de,
        explanationDe: `„${stripRuby(pl.jp)}予定です“ (${pl.de}).`,
      },
    ],
  };
}
