import { JlptLevel } from '../types/kanji';

/** Vorlage für generierte Lesetexte. `{x}` wird durch einen Wert aus `slots.x` ersetzt, überall durch denselben. */
export interface ReadingTemplate {
  level: JlptLevel;
  title: string;
  genreDe: string;
  summaryDe: string;
  text: string;
  slots: Record<string, readonly string[]>;
}

export const READING_TEMPLATES: ReadingTemplate[] = [
  {
    level: 'N5',
    title: '毎朝[まいあさ]の生活[せいかつ]',
    genreDe: 'Alltag',
    summaryDe: 'Ein Morgen von Aufstehen bis Losfahren.',
    text: 'わたしは毎朝[まいあさ]{wake}に起[お]きます。朝[あさ]ごはんの後[あと]で{drink}を飲[の]みます。それから電車[でんしゃ]で{place}へ行[い]きます。',
    slots: {
      wake: ['六時[ろくじ]', '七時[しちじ]', '八時[はちじ]'],
      drink: ['水[みず]', 'お茶[ちゃ]', '牛乳[ぎゅうにゅう]'],
      place: ['学校[がっこう]', '図書館[としょかん]', '公園[こうえん]'],
    },
  },
  {
    level: 'N5',
    title: '{day}の買[か]い物[もの]',
    genreDe: 'Einkaufen',
    summaryDe: 'Ein Einkauf am Wochenende.',
    text: '{day}に{person}と新[あたら]しい店[みせ]へ行[い]きました。わたしは{item}を買[か]いました。{price}でした。',
    slots: {
      day: ['土曜日[どようび]', '日曜日[にちようび]'],
      person: ['友[とも]だち', '母[はは]', '兄[あに]'],
      item: ['白[しろ]いシャツ', '黒[くろ]いかばん', '赤[あか]い傘[かさ]'],
      price: ['千円[せんえん]', '二千円[にせんえん]', '三千円[さんぜんえん]'],
    },
  },
  {
    level: 'N5',
    title: 'わたしの家族[かぞく]',
    genreDe: 'Familie',
    summaryDe: 'Jemand stellt die eigene Familie vor.',
    text: 'わたしの家族[かぞく]は{size}です。父[ちち]は{job}です。日曜日[にちようび]はみんなで{plan}。',
    slots: {
      size: ['三人[さんにん]', '四人[よにん]', '五人[ごにん]'],
      job: ['先生[せんせい]', '医者[いしゃ]', '会社員[かいしゃいん]'],
      plan: ['映画[えいが]を見[み]ます', '公園[こうえん]を歩[ある]きます', '晩[ばん]ごはんを作[つく]ります'],
    },
  },
  {
    level: 'N5',
    title: 'たんじょうび',
    genreDe: 'Feiern',
    summaryDe: 'Heute hat jemand Geburtstag.',
    text: '今日[きょう]は{month}{day}です。わたしのたんじょうびです。{person}がケーキをくれました。とてもおいしかったです。',
    slots: {
      month: ['一月[いちがつ]', '四月[しがつ]', '七月[しちがつ]', '九月[くがつ]', '十月[じゅうがつ]'],
      day: ['二日[ふつか]', '三日[みっか]', '五日[いつか]', '八日[ようか]', '十日[とおか]'],
      person: ['友[とも]だち', '母[はは]', '父[ちち]'],
    },
  },
  {
    level: 'N5',
    title: 'わたしのクラス',
    genreDe: 'Schule',
    summaryDe: 'Wer sitzt mit im Unterricht?',
    text: 'わたしのクラスに学生[がくせい]が{all}います。日本人[にほんじん]は{some}です。先生[せんせい]は{country}の人[ひと]です。',
    slots: {
      all: ['十五人[じゅうごにん]', '二十人[にじゅうにん]', '三十人[さんじゅうにん]'],
      some: ['一人[ひとり]', '二人[ふたり]', '三人[さんにん]'],
      country: ['アメリカ', 'イタリア', '中国[ちゅうごく]'],
    },
  },
  {
    level: 'N5',
    title: 'りんごと水[みず]',
    genreDe: 'Einkaufen',
    summaryDe: 'Im Supermarkt gibt es günstiges Obst.',
    text: 'スーパーへ行[い]きました。りんごは一[ひと]つ{price}でした。わたしは{count}買[か]いました。それから、水[みず]を{bottles}買[か]いました。',
    slots: {
      price: ['百円[ひゃくえん]', '二百円[にひゃくえん]', '百五十円[ひゃくごじゅうえん]'],
      count: ['三[みっ]つ', '四[よっ]つ', '五[いつ]つ'],
      bottles: ['一本[いっぽん]', '二本[にほん]', '三本[さんぼん]'],
    },
  },
  {
    level: 'N5',
    title: 'わたしの一週間[いっしゅうかん]',
    genreDe: 'Alltag',
    summaryDe: 'Was in dieser Woche ansteht.',
    text: '{first}は{sport}。{second}は{evening}。日曜日[にちようび]はうちで休[やす]みます。',
    slots: {
      first: ['月曜日[げつようび]', '火曜日[かようび]'],
      second: ['水曜日[すいようび]', '木曜日[もくようび]', '金曜日[きんようび]'],
      sport: ['テニスをします', 'プールでおよぎます', 'サッカーをします'],
      evening: ['日本語[にほんご]の本[ほん]を読[よ]みます', '友[とも]だちとカラオケに行[い]きます', '母[はは]と買[か]い物[もの]をします'],
    },
  },
  {
    level: 'N5',
    title: '山[やま]の上[うえ]で',
    genreDe: 'Ausflug',
    summaryDe: 'Ein Ausflug in die Berge.',
    text: '{day}に友[とも]だちと山[やま]へ行[い]きました。大[おお]きい{sight}を見[み]ました。山[やま]の上[うえ]で{action}。',
    slots: {
      day: ['土曜日[どようび]', '日曜日[にちようび]', '五月[ごがつ]'],
      sight: ['木[き]', '川[かわ]', '鳥[とり]'],
      action: ['お茶[ちゃ]を飲[の]みました', 'パンを食[た]べました', '水[みず]を飲[の]みました'],
    },
  },
  {
    level: 'N5',
    title: '今日[きょう]の天気[てんき]',
    genreDe: 'Wetter & Tag',
    summaryDe: 'Das Wetter bestimmt den Plan.',
    text: '今日[きょう]は{weather}。夜[よる]はうちで{show}を見[み]ます。',
    slots: {
      weather: [
        '雨[あめ]です。だから、本[ほん]を読[よ]みます',
        '天気[てんき]がいいです。だから、外[そと]でサッカーをします',
        'とても暑[あつ]いです。だから、水[みず]をたくさん飲[の]みます',
      ],
      show: ['テレビ', 'ニュース', '日本[にほん]のドラマ'],
    },
  },
  {
    level: 'N5',
    title: 'つくえの{place}',
    genreDe: 'Zimmer',
    summaryDe: 'Wo liegt was?',
    text: 'つくえの{place}に{thing}があります。となりに小[ちい]さいかばんがあります。かばんの中[なか]に{inside}があります。',
    slots: {
      place: ['上[うえ]', '下[した]', '右[みぎ]', '左[ひだり]'],
      thing: ['日本[にほん]の本[ほん]', '水[みず]', 'カメラ'],
      inside: ['お金[かね]', 'ペン', '手紙[てがみ]'],
    },
  },
  {
    level: 'N5',
    title: '駅[えき]の前[まえ]で',
    genreDe: 'Verabredung',
    summaryDe: 'Jemand wartet am Bahnhof.',
    text: '今[いま]、{time}です。わたしは駅[えき]の前[まえ]にいます。あと{wait}で友[とも]だちが来[き]ます。二人[ふたり]で{food}を食[た]べます。',
    slots: {
      time: ['一時[いちじ]', '三時[さんじ]', '十二時[じゅうにじ]'],
      wait: ['五分[ごふん]', '十分[じゅっぷん]', '二十分[にじゅっぷん]'],
      food: ['すし', 'ラーメン', 'カレー'],
    },
  },
  {
    level: 'N5',
    title: '父[ちち]と母[はは]',
    genreDe: 'Familie',
    summaryDe: 'Der Alltag der Eltern.',
    text: '父[ちち]は毎日[まいにち]{time}に家[いえ]を出[で]ます。母[はは]は{place}ではたらいています。わたしは夜[よる]、二人[ふたり]と話[はな]します。',
    slots: {
      time: ['六時[ろくじ]', '七時[しちじ]', '八時[はちじ]'],
      place: ['学校[がっこう]', '本屋[ほんや]', '会社[かいしゃ]'],
    },
  },
  {
    level: 'N5',
    title: '日本[にほん]へ来[き]ました',
    genreDe: 'Leben in Japan',
    summaryDe: 'Jemand erzählt vom Leben in Tokio.',
    text: '{years}前[まえ]に日本[にほん]へ来[き]ました。今[いま]は東京[とうきょう]にいます。東京[とうきょう]は人[ひと]が多[おお]いです。でも、{food}がとてもおいしいです。',
    slots: {
      years: ['一年[いちねん]', '三年[さんねん]', '五年[ごねん]'],
      food: ['水[みず]', '魚[さかな]', 'すし'],
    },
  },
  {
    level: 'N4',
    title: '旅行[りょこう]の予定[よてい]',
    genreDe: 'Reise',
    summaryDe: 'Eine Reise ist schon gebucht.',
    text: '{when}{city}へ旅行[りょこう]します。もう切符[きっぷ]を買[か]って、ホテルも予約[よやく]しました。{city}で{plan}予定[よてい]です。',
    slots: {
      // 来週 und 来月 stehen ohne に, 春休み dagegen mit に.
      when: ['来週[らいしゅう]、', '来月[らいげつ]、', '春休[はるやす]みに'],
      city: ['京都[きょうと]', '大阪[おおさか]', '神戸[こうべ]'],
      plan: ['古[ふる]いお寺[てら]を見[み]る', '写真[しゃしん]を撮[と]る', '有名[ゆうめい]な料理[りょうり]を食[た]べる'],
    },
  },
  {
    level: 'N4',
    title: '病院[びょういん]と薬[くすり]',
    genreDe: 'Gesundheit',
    summaryDe: 'Jemand ist krank und bleibt zu Hause.',
    text: '{since}から{pain}が痛[いた]いので、今日[きょう]は{absence}を休[やす]みました。病院[びょういん]で薬[くすり]をもらって、今[いま]は家[いえ]で寝[ね]ています。',
    slots: {
      since: ['昨日[きのう]の夜[よる]', '今朝[けさ]', 'おととい'],
      pain: ['頭[あたま]', 'のど', 'お腹[なか]'],
      absence: ['会社[かいしゃ]', '学校[がっこう]', 'アルバイト'],
    },
  },
  {
    level: 'N4',
    title: '間[ま]に合[あ]わなかった朝[あさ]',
    genreDe: 'Unterwegs',
    summaryDe: 'Eine Verspätung bringt den Plan durcheinander.',
    text: '今朝[けさ]、{vehicle}が{delay}も遅[おく]れたので、{event}に間[ま]に合[あ]いませんでした。明日[あした]はもっと早[はや]く家[いえ]を出[で]ようと思[おも]います。',
    slots: {
      vehicle: ['電車[でんしゃ]', 'バス', '地下鉄[ちかてつ]'],
      delay: ['十分[じゅっぷん]', '二十分[にじゅっぷん]', '三十分[さんじゅっぷん]'],
      event: ['会議[かいぎ]', '授業[じゅぎょう]', '映画[えいが]'],
    },
  },
  {
    level: 'N4',
    title: '新[あたら]しいアルバイト',
    genreDe: 'Arbeit',
    summaryDe: 'Die ersten Tage in einem Nebenjob.',
    text: '{since}から{place}でアルバイトをしています。店長[てんちょう]は{boss}。毎日[まいにち]いそがしいですが、仕事[しごと]は楽[たの]しいです。',
    slots: {
      since: ['先週[せんしゅう]', '先月[せんげつ]', '四月[しがつ]'],
      place: ['駅前[えきまえ]の店[みせ]', '本屋[ほんや]', 'レストラン'],
      boss: ['とても親切[しんせつ]です', 'いつも元気[げんき]です', '少[すこ]しきびしいです'],
    },
  },
  {
    level: 'N4',
    title: '好[す]きな季節[きせつ]',
    genreDe: 'Jahreszeiten',
    summaryDe: 'Welche Jahreszeit ist die schönste?',
    text: 'わたしは{season}。去年[きょねん]の休[やす]みには{place}へ行[い]きました。来年[らいねん]も行[い]きたいと思[おも]っています。',
    slots: {
      season: [
        '春[はる]が一番[いちばん]好[す]きです。花[はな]がきれいだからです',
        '夏[なつ]が一番[いちばん]好[す]きです。毎日[まいにち]泳[およ]げるからです',
        '秋[あき]が一番[いちばん]好[す]きです。食[た]べ物[もの]がおいしいからです',
        '冬[ふゆ]が一番[いちばん]好[す]きです。スキーができるからです',
      ],
      place: ['海[うみ]', '山[やま]', '京都[きょうと]'],
    },
  },
  {
    level: 'N4',
    title: '料理[りょうり]を習[なら]う',
    genreDe: 'Kochen',
    summaryDe: 'Jemand lernt ein neues Gericht.',
    text: '昨日[きのう]、{teacher}に{dish}の作[つく]り方[かた]を教[おし]えてもらいました。まず、{food}を小[ちい]さく切[き]ります。思[おも]ったより{result}。',
    slots: {
      teacher: ['母[はは]', '姉[あね]', '友[とも]だち'],
      dish: ['カレー', 'スープ'],
      food: ['肉[にく]', '野菜[やさい]', '魚[さかな]'],
      result: ['簡単[かんたん]でした', '時間[じかん]がかかりました', 'おいしくできました'],
    },
  },
  {
    level: 'N4',
    title: '漢字[かんじ]の勉強[べんきょう]',
    genreDe: 'Lernen',
    summaryDe: 'Jemand bereitet sich auf eine Prüfung vor.',
    text: '毎日[まいにち]{time}ぐらい漢字[かんじ]を勉強[べんきょう]しています。漢字[かんじ]は{problem}が、本[ほん]が読[よ]めるとうれしいです。{exam}試験[しけん]があるので、もっとがんばるつもりです。',
    slots: {
      time: ['十五分[じゅうごふん]', '三十分[さんじゅっぷん]', '一時間[いちじかん]'],
      problem: ['難[むずか]しいです', '多[おお]いです', 'まだ少[すこ]ししか書[か]けません'],
      exam: ['来週[らいしゅう]、', '来月[らいげつ]、', '七月[しちがつ]に'],
    },
  },
  {
    level: 'N4',
    title: '新[あたら]しい部屋[へや]',
    genreDe: 'Wohnen',
    summaryDe: 'Jemand hat eine neue Wohnung gemietet.',
    text: '新[あたら]しい部屋[へや]を借[か]りました。{room}。駅[えき]まで歩[ある]いて{walk}です。{day}友[とも]だちが遊[あそ]びに来[く]る予定[よてい]です。',
    slots: {
      room: [
        '少[すこ]し小[ちい]さいですが、とても明[あか]るいです',
        '古[ふる]い建物[たてもの]ですが、中[なか]はきれいです',
        '駅[えき]から遠[とお]くないし、とても静[しず]かです',
      ],
      walk: ['五分[ごふん]', '十分[じゅっぷん]', '十五分[じゅうごふん]'],
      day: ['土曜日[どようび]に', '日曜日[にちようび]に', '明日[あした]、'],
    },
  },
  {
    level: 'N4',
    title: '忘[わす]れ物[もの]',
    genreDe: 'Unterwegs',
    summaryDe: 'Eine Tasche bleibt unterwegs liegen.',
    text: '{vehicle}の中[なか]にかばんを忘[わす]れてしまいました。かばんには{thing}が入[はい]っていました。すぐに電話[でんわ]で聞[き]いたら、{result}。',
    slots: {
      vehicle: ['電車[でんしゃ]', 'バス', 'タクシー'],
      thing: ['日本語[にほんご]の本[ほん]', 'お金[かね]', '家族[かぞく]の写真[しゃしん]'],
      result: ['まだありました', '明日[あした]もう一度[いちど]電話[でんわ]してくださいと言[い]われました'],
    },
  },
  {
    level: 'N4',
    title: '朝[あさ]の運動[うんどう]',
    genreDe: 'Gesundheit',
    summaryDe: 'Jemand läuft jeden Morgen.',
    text: '体[からだ]のために、{since}から毎朝[まいあさ]{time}走[はし]っています。朝[あさ]は人[ひと]が少[すく]なくて、気持[きも]ちがいいです。{person}も一緒[いっしょ]に走[はし]ることがあります。',
    slots: {
      since: ['去年[きょねん]', '先月[せんげつ]', '今年[ことし]の春[はる]'],
      time: ['二十分[にじゅっぷん]', '三十分[さんじゅっぷん]', '一時間[いちじかん]'],
      person: ['兄[あに]', '妹[いもうと]', '友[とも]だち'],
    },
  },
  {
    level: 'N4',
    title: '{name}さんへのメール',
    genreDe: 'Nachricht',
    summaryDe: 'Eine Einladung zum gemeinsamen Ausflug.',
    text: '{name}さん、{day}みんなで{event}を見[み]に行[い]きませんか。{time}に駅[えき]の前[まえ]で会[あ]いましょう。行[い]けるかどうか、明日[あした]までに教[おし]えてください。',
    slots: {
      name: ['田中[たなか]', '山田[やまだ]', '中川[なかがわ]'],
      day: ['土曜日[どようび]に', '日曜日[にちようび]に', '来週[らいしゅう]、'],
      event: ['映画[えいが]', '海[うみ]', '花[はな]'],
      time: ['十時[じゅうじ]', '一時[いちじ]', '三時[さんじ]'],
    },
  },
];
