import { JlptLevel } from '../types/kanji';

export interface KanjiReadingPassage {
  id: string;
  level: JlptLevel;
  title: string;
  genreDe: string;
  textJp: string; // Inline Furigana: 漢字[かんじ]
  summaryDe: string;
}

export const KANJI_READING_BANK: KanjiReadingPassage[] = [
  {
    id: 'kr-n5-1',
    level: 'N5',
    title: '朝[あさ]の駅[えき]とコーヒー',
    genreDe: 'Alltag',
    textJp:
      'わたしは毎朝[まいあさ]七時[しちじ]に起[お]きます。八時[はちじ]に駅[えき]の前[まえ]で小[ちい]さいコーヒーを飲[の]みます。それから電車[でんしゃ]で学校[がっこう]へ行[い]きます。',
    summaryDe: 'Ein kurzer Morgenablauf vor der Schule.',
  },
  {
    id: 'kr-n5-2',
    level: 'N5',
    title: '月曜日[げつようび]の天気[てんき]',
    genreDe: 'Wetter & Tag',
    textJp:
      '今日[きょう]は月曜日[げつようび]です。朝[あさ]は雨[あめ]でしたが、昼[ひる]から晴[は]れました。私[わたし]は午後[ごご]三時[さんじ]に山[やま]の近[ちか]くの公園[こうえん]へ行[い]きました。',
    summaryDe: 'Wetterumschwung am Montag und ein Nachmittag im Park.',
  },
  {
    id: 'kr-n5-3',
    level: 'N5',
    title: '友[とも]だちと買[か]い物[もの]',
    genreDe: 'Einkaufen',
    textJp:
      '日曜日[にちようび]に友[とも]だちと大[おお]きい店[みせ]へ行[い]きました。私[わたし]は新[あたら]しい本[ほん]を二冊[にさつ]買[か]いました。白[しろ]いシャツは二千円[にせんえん]でした。',
    summaryDe: 'Einkaufsbummel mit einem Freund am Sonntag.',
  },
  {
    id: 'kr-n5-4',
    level: 'N5',
    title: '家族[かぞく]の晩[ばん]ごはん',
    genreDe: 'Familie',
    textJp:
      '母[はは]は毎日[まいにち]おいしい料理[りょうり]を作[つく]ります。今日[きょう]の夜[よる]は父[ちち]と魚[さかな]とご飯[はん]を食[た]べました。弟[おとうと]は水[みず]を二杯[にはい]飲[の]みました。',
    summaryDe: 'Gemeinsames Abendessen mit der Familie.',
  },
  {
    id: 'kr-n5-5',
    level: 'N5',
    title: '図書館[としょかん]の午後[ごご]',
    genreDe: 'Lernen',
    textJp:
      '学校[がっこう]の後[あと]で、静[しず]かな図書館[としょかん]へ行[い]きました。日本語[にほんご]の本[ほん]を一時間[いちじかん]読[よ]んで、新[あたら]しい漢字[かんじ]を十個[じゅっこ]書[か]きました。',
    summaryDe: 'Nach der Schule in der ruhigen Bibliothek lernen.',
  },
  {
    id: 'kr-n5-6',
    level: 'N5',
    title: '東京駅[とうきょうえき]のまわり',
    genreDe: 'Orientierung',
    textJp:
      '東京駅[とうきょうえき]の東[ひがし]には大[おお]きいホテルがあります。西[にし]には高[たか]いビルがたくさんあります。駅[えき]から北[きた]へ五分[ごふん]歩[ある]きます。そこに私[わたし]の会社[かいしゃ]があります。',
    summaryDe: 'Wegbeschreibung rund um den Bahnhof Tokio.',
  },
  {
    id: 'kr-n4-1',
    level: 'N4',
    title: '京都[きょうと]への旅行[りょこう]',
    genreDe: 'Reise',
    textJp:
      '来月[らいげつ]の休[やす]みに京都[きょうと]へ旅行[りょこう]します。もうホテルを予約[よやく]して、切符[きっぷ]も買[か]いました。古[ふる]いお寺[てら]をたくさん見[み]て、写真[しゃしん]を撮[と]る予定[よてい]です。',
    summaryDe: 'Reisevorbereitungen für den nächsten Monat in Kyoto.',
  },
  {
    id: 'kr-n4-2',
    level: 'N4',
    title: '病院[びょういん]へ行[い]った日[ひ]',
    genreDe: 'Gesundheit',
    textJp:
      '昨日[きのう]の夜[よる]から頭[あたま]が痛[いた]くて、熱[ねつ]も少[すこ]しありました。今朝[けさ]は会社[かいしゃ]を休[やす]んで、駅[えき]の近[ちか]くの病院[びょういん]へ行[い]きました。薬[くすり]を飲[の]んで、家[いえ]で寝[ね]ます。',
    summaryDe: 'Ein freier Tag wegen Kopfschmerzen und Fieber.',
  },
  {
    id: 'kr-n4-3',
    level: 'N4',
    title: '新[あたら]しいアルバイト',
    genreDe: 'Arbeit',
    textJp:
      '先週[せんしゅう]から駅[えき]のカフェで働[はたら]き始[はじ]めました。仕事[しごと]は忙[いそが]しいですが、店長[てんちょう]はとても親切[しんせつ]です。週末[しゅうまつ]は特[とく]にお客[きゃく]さんが多[おお]いです。',
    summaryDe: 'Die erste Woche im neuen Nebenjob im Café.',
  },
  {
    id: 'kr-n4-4',
    level: 'N4',
    title: '日本語[にほんご]の勉強[べんきょう]方法[ほうほう]',
    genreDe: 'Lernen',
    textJp:
      '毎日[まいにち]十五分[じゅうごふん]だけ漢字[かんじ]を復習[ふくしゅう]しています。前[まえ]は難[むずか]しいと思[おも]いましたが、最近[さいきん]は少[すこ]しずつ読[よ]めるようになりました。続[つづ]けることが大切[たいせつ]です。',
    summaryDe: 'Warum kurzes tägliches Üben beim Kanji-Lernen hilft.',
  },
  {
    id: 'kr-n4-5',
    level: 'N4',
    title: '忘[わす]れた傘[かさ]',
    genreDe: 'Alltag',
    textJp:
      '朝[あさ]は雨[あめ]が降[ふ]っていたので、黒[くろ]い傘[かさ]を持[も]って出[で]かけました。でも、帰[かえ]りの電車[でんしゃ]の中[なか]に傘[かさ]を忘[わす]れてしまいました。明日[あした]、駅[えき]で聞[き]いてみます。',
    summaryDe: 'Ein vergessener Regenschirm im Abendzug.',
  },
  {
    id: 'kr-n4-6',
    level: 'N4',
    title: '週末[しゅうまつ]の料理[りょうり]',
    genreDe: 'Freizeit',
    textJp:
      '土曜日[どようび]の午後[ごご]、姉[あね]に教[おし]えてもらってカレーを作[つく]りました。野菜[やさい]を切[き]って、三十分[さんじゅっぷん]くらい煮[に]ました。とてもおいしかったので、また作[つく]りたいです。',
    summaryDe: 'Gemeinsam mit der älteren Schwester Curry kochen.',
  },
];
