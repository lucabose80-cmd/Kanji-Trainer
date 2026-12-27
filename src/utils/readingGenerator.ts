import { KanjiReadingPassage, KanjiReadingQuestion } from '../data/readingBank';
import { JlptLevel } from '../types/kanji';
import { lookupKanjiVocab } from './vocabSync';

interface Option {
  jp: string;
  de: string;
}

interface QuestionSpec {
  questionDe: string;
  options: readonly Option[];
  picked: Option;
}

interface Scenario {
  title: string;
  genreDe: string;
  summaryDe: string;
  textJp: string;
  questions: QuestionSpec[];
}

type Pick = <T>(arr: readonly T[]) => T;

/** Liefert unabhängige Auswahlen, damit alle Textkombinationen vorkommen können. */
function createPicker(seed: number): Pick {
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
  for (const ch of stripRuby(text)) {
    if (ch >= '\u4e00' && ch <= '\u9faf') set.add(ch);
  }
  return Array.from(set).slice(0, 8);
}

function buildGlossary(textJp: string): KanjiReadingPassage['glossary'] {
  const byWord = new Map<string, KanjiReadingPassage['glossary'][number]>();
  for (const match of textJp.matchAll(/([\u4e00-\u9faf]+)\[([^\]]+)\]/g)) {
    const entry = lookupKanjiVocab(match[1]);
    if (entry && entry.reading === match[2]) {
      byWord.set(entry.jp, { jp: entry.jp, reading: entry.reading, de: entry.de });
    }
  }
  return Array.from(byWord.values());
}

const N5_SCENARIOS: ((pick: Pick) => Scenario)[] = [
  (pick) => {
    const wakes = [
      { jp: '六時[ろくじ]', de: 'Um 6 Uhr' },
      { jp: '七時[しちじ]', de: 'Um 7 Uhr' },
      { jp: '八時[はちじ]', de: 'Um 8 Uhr' },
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
    const wake = pick(wakes);
    const drink = pick(drinks);
    const place = pick(places);
    return {
      title: '毎朝[まいあさ]の生活[せいかつ]',
      genreDe: 'Alltag',
      summaryDe: 'Ein Morgen von Aufstehen bis Losfahren.',
      textJp: `わたしは毎朝[まいあさ]${wake.jp}に起[お]きます。朝[あさ]ごはんの後[あと]で${drink.jp}を飲[の]みます。それから電車[でんしゃ]で${place.jp}へ行[い]きます。`,
      questions: [
        { questionDe: 'Um wie viel Uhr steht die Person auf?', options: wakes, picked: wake },
        { questionDe: 'Was trinkt sie nach dem Frühstück?', options: drinks, picked: drink },
        { questionDe: 'Wohin fährt sie mit dem Zug?', options: places, picked: place },
      ],
    };
  },
  (pick) => {
    const people = [
      { jp: '友[とも]だち', de: 'Mit einem Freund oder einer Freundin' },
      { jp: '母[はは]', de: 'Mit der Mutter' },
      { jp: '兄[あに]', de: 'Mit dem älteren Bruder' },
    ];
    const items = [
      { jp: '白[しろ]いシャツ', de: 'Ein weißes Hemd' },
      { jp: '黒[くろ]いかばん', de: 'Eine schwarze Tasche' },
      { jp: '赤[あか]い傘[かさ]', de: 'Einen roten Regenschirm' },
    ];
    const prices = [
      { jp: '千円[せんえん]', de: '1.000 Yen' },
      { jp: '二千円[にせんえん]', de: '2.000 Yen' },
      { jp: '三千円[さんぜんえん]', de: '3.000 Yen' },
    ];
    const day = pick(['土曜日[どようび]', '日曜日[にちようび]']);
    const person = pick(people);
    const item = pick(items);
    const price = pick(prices);
    return {
      title: `${day}の買[か]い物[もの]`,
      genreDe: 'Einkaufen',
      summaryDe: 'Ein Einkauf am Wochenende.',
      textJp: `${day}に${person.jp}と新[あたら]しい店[みせ]へ行[い]きました。わたしは${item.jp}を買[か]いました。${price.jp}でした。`,
      questions: [
        { questionDe: 'Mit wem war die Person einkaufen?', options: people, picked: person },
        { questionDe: 'Was hat sie gekauft?', options: items, picked: item },
        { questionDe: 'Wie viel hat es gekostet?', options: prices, picked: price },
      ],
    };
  },
  (pick) => {
    const sizes = [
      { jp: '三人[さんにん]', de: 'Drei' },
      { jp: '四人[よにん]', de: 'Vier' },
      { jp: '五人[ごにん]', de: 'Fünf' },
    ];
    const jobs = [
      { jp: '先生[せんせい]', de: 'Lehrer' },
      { jp: '医者[いしゃ]', de: 'Arzt' },
      { jp: '会社員[かいしゃいん]', de: 'Firmenangestellter' },
    ];
    const plans = [
      { jp: '映画[えいが]を見[み]ます', de: 'Einen Film ansehen' },
      { jp: '公園[こうえん]を歩[ある]きます', de: 'Im Park spazieren gehen' },
      { jp: '晩[ばん]ごはんを作[つく]ります', de: 'Abendessen kochen' },
    ];
    const size = pick(sizes);
    const job = pick(jobs);
    const plan = pick(plans);
    return {
      title: 'わたしの家族[かぞく]',
      genreDe: 'Familie',
      summaryDe: 'Jemand stellt die eigene Familie vor.',
      textJp: `わたしの家族[かぞく]は${size.jp}です。父[ちち]は${job.jp}です。日曜日[にちようび]はみんなで${plan.jp}。`,
      questions: [
        { questionDe: 'Wie viele Personen gehören zur Familie?', options: sizes, picked: size },
        { questionDe: 'Was ist der Vater von Beruf?', options: jobs, picked: job },
        { questionDe: 'Was macht die Familie sonntags zusammen?', options: plans, picked: plan },
      ],
    };
  },
];

const N4_SCENARIOS: ((pick: Pick) => Scenario)[] = [
  (pick) => {
    const cities = [
      { jp: '京都[きょうと]', de: 'Nach Kyoto' },
      { jp: '大阪[おおさか]', de: 'Nach Osaka' },
      { jp: '神戸[こうべ]', de: 'Nach Kobe' },
    ];
    const plans = [
      { jp: '古[ふる]いお寺[てら]を見[み]る', de: 'Alte Tempel ansehen' },
      { jp: '写真[しゃしん]を撮[と]る', de: 'Fotos machen' },
      { jp: '有名[ゆうめい]な料理[りょうり]を食[た]べる', de: 'Berühmte Gerichte essen' },
    ];
    // 来週 und 来月 stehen ohne に, 春休み dagegen mit に.
    const whens = [
      { jp: '来週[らいしゅう]、', de: 'Nächste Woche' },
      { jp: '来月[らいげつ]、', de: 'Nächsten Monat' },
      { jp: '春休[はるやす]みに', de: 'In den Frühlingsferien' },
    ];
    const city = pick(cities);
    const plan = pick(plans);
    const when = pick(whens);
    return {
      title: '旅行[りょこう]の予定[よてい]',
      genreDe: 'Reise',
      summaryDe: 'Eine Reise ist schon gebucht.',
      textJp: `${when.jp}${city.jp}へ旅行[りょこう]します。もう切符[きっぷ]を買[か]って、ホテルも予約[よやく]しました。${city.jp}で${plan.jp}予定[よてい]です。`,
      questions: [
        { questionDe: 'Wohin geht die Reise?', options: cities, picked: city },
        { questionDe: 'Wann findet die Reise statt?', options: whens, picked: when },
        { questionDe: 'Was ist dort geplant?', options: plans, picked: plan },
      ],
    };
  },
  (pick) => {
    const sinces = [
      { jp: '昨日[きのう]の夜[よる]', de: 'Seit gestern Abend' },
      { jp: '今朝[けさ]', de: 'Seit heute Morgen' },
      { jp: 'おととい', de: 'Seit vorgestern' },
    ];
    const pains = [
      { jp: '頭[あたま]', de: 'Der Kopf' },
      { jp: 'のど', de: 'Der Hals' },
      { jp: 'お腹[なか]', de: 'Der Bauch' },
    ];
    const absences = [
      { jp: '会社[かいしゃ]', de: 'In der Firma' },
      { jp: '学校[がっこう]', de: 'In der Schule' },
      { jp: 'アルバイト', de: 'Beim Nebenjob' },
    ];
    const since = pick(sinces);
    const pain = pick(pains);
    const absence = pick(absences);
    return {
      title: '病院[びょういん]と薬[くすり]',
      genreDe: 'Gesundheit',
      summaryDe: 'Jemand ist krank und bleibt zu Hause.',
      textJp: `${since.jp}から${pain.jp}が痛[いた]いので、今日[きょう]は${absence.jp}を休[やす]みました。病院[びょういん]で薬[くすり]をもらって、今[いま]は家[いえ]で寝[ね]ています。`,
      questions: [
        { questionDe: 'Seit wann hat die Person Schmerzen?', options: sinces, picked: since },
        { questionDe: 'Was tut weh?', options: pains, picked: pain },
        { questionDe: 'Wo fehlt sie heute?', options: absences, picked: absence },
      ],
    };
  },
  (pick) => {
    const vehicles = [
      { jp: '電車[でんしゃ]', de: 'Der Zug' },
      { jp: 'バス', de: 'Der Bus' },
      { jp: '地下鉄[ちかてつ]', de: 'Die U-Bahn' },
    ];
    const delays = [
      { jp: '十分[じゅっぷん]', de: '10 Minuten' },
      { jp: '二十分[にじゅっぷん]', de: '20 Minuten' },
      { jp: '三十分[さんじゅっぷん]', de: '30 Minuten' },
    ];
    const events = [
      { jp: '会議[かいぎ]', de: 'Zu einer Besprechung' },
      { jp: '授業[じゅぎょう]', de: 'Zum Unterricht' },
      { jp: '映画[えいが]', de: 'Zu einem Film' },
    ];
    const vehicle = pick(vehicles);
    const delay = pick(delays);
    const event = pick(events);
    return {
      title: '間[ま]に合[あ]わなかった朝[あさ]',
      genreDe: 'Unterwegs',
      summaryDe: 'Eine Verspätung bringt den Plan durcheinander.',
      textJp: `今朝[けさ]、${vehicle.jp}が${delay.jp}も遅[おく]れたので、${event.jp}に間[ま]に合[あ]いませんでした。明日[あした]はもっと早[はや]く家[いえ]を出[で]ようと思[おも]います。`,
      questions: [
        { questionDe: 'Was hatte Verspätung?', options: vehicles, picked: vehicle },
        { questionDe: 'Wie groß war die Verspätung?', options: delays, picked: delay },
        { questionDe: 'Wozu kam die Person zu spät?', options: events, picked: event },
      ],
    };
  },
];

export function isGeneratedPassage(id: string): boolean {
  return id.startsWith('gen-');
}

/** Erzeugt einen Lesetext. `avoidText` verhindert, dass direkt derselbe Text noch einmal kommt. */
export function generateKanjiReading(level: JlptLevel, seed: number, avoidText?: string): KanjiReadingPassage {
  const s = Math.abs(seed);
  const pick = createPicker(s);
  const scenarios = level === 'N5' ? N5_SCENARIOS : N4_SCENARIOS;
  let scenario = pick(scenarios)(pick);
  while (scenario.textJp === avoidText) scenario = pick(scenarios)(pick);

  const questions: KanjiReadingQuestion[] = scenario.questions.map((q, i) => ({
    id: `gen-q${i}-${s}`,
    questionDe: q.questionDe,
    choices: q.options.map((o) => o.de),
    answer: q.picked.de,
    explanationDe: `Im Text steht „${stripRuby(q.picked.jp).replace(/、$/, '')}“.`,
  }));

  return {
    id: `gen-kr-${level}-${s}`,
    level,
    title: scenario.title,
    genreDe: `Neu generiert · ${scenario.genreDe}`,
    textJp: scenario.textJp,
    summaryDe: scenario.summaryDe,
    focusKanji: extractKanji(scenario.textJp),
    glossary: buildGlossary(scenario.textJp),
    questions,
  };
}
