import { JlptLevel } from '../types/kanji';

export interface KanjiReadingQuestion {
  id: string;
  questionDe: string;
  choices: string[];
  answer: string;
  explanationDe: string;
}

export interface KanjiReadingPassage {
  id: string;
  level: JlptLevel;
  title: string;
  genreDe: string;
  textJp: string; // Inline Furigana: 漢字[かんじ]
  summaryDe: string;
  focusKanji: string[];
  glossary: { jp: string; reading: string; de: string }[];
  questions: KanjiReadingQuestion[];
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
    focusKanji: ['朝', '駅', '前', '飲', '電', '車', '学', '校'],
    glossary: [
      { jp: '毎朝', reading: 'まいあさ', de: 'jeden Morgen' },
      { jp: '起きます', reading: 'おきます', de: 'aufstehen' },
      { jp: '駅の前', reading: 'えきのまえ', de: 'vor dem Bahnhof' },
      { jp: '電車', reading: 'でんしゃ', de: 'Zug' },
    ],
    questions: [
      {
        id: 'krq-n5-1a',
        questionDe: 'Um wie viel Uhr steht die Person jeden Morgen auf?',
        choices: ['Um 6 Uhr', 'Um 7 Uhr', 'Um 8 Uhr'],
        answer: 'Um 7 Uhr',
        explanationDe: 'Im Text steht: 「毎朝七時に起きます。」(jeden Morgen um 7 Uhr).',
      },
      {
        id: 'krq-n5-1b',
        questionDe: 'Was trinkt sie um 8 Uhr vor dem Bahnhof?',
        choices: ['Einen kleinen Kaffee', 'Einen großen Tee', 'Wasser'],
        answer: 'Einen kleinen Kaffee',
        explanationDe: '„小さいコーヒーを飲みます“ = trinkt einen kleinen Kaffee.',
      },
      {
        id: 'krq-n5-1c',
        questionDe: 'Wie fährt sie zur Schule?',
        choices: ['Mit dem Bus', 'Mit dem Zug', 'Zu Fuß'],
        answer: 'Mit dem Zug',
        explanationDe: '„電車で学校へ行きます“ = fährt mit dem Zug zur Schule.',
      },
    ],
  },
  {
    id: 'kr-n5-2',
    level: 'N5',
    title: '月曜日[げつようび]の天気[てんき]',
    genreDe: 'Wetter & Tag',
    textJp:
      '今日[きょう]は月曜日[げつようび]です。朝[あさ]は雨[あめ]でしたが、昼[ひる]から晴[は]れました。私[わたし]は午後[ごご]三時[さんじ]に山[やま]の近[ちか]くの公園[こうえん]へ行[い]きました。',
    summaryDe: 'Wetterumschwung am Montag und ein Nachmittag im Park.',
    focusKanji: ['月', '天', '気', '雨', '昼', '午', '山', '近'],
    glossary: [
      { jp: '月曜日', reading: 'げつようび', de: 'Montag' },
      { jp: '晴れました', reading: 'はれました', de: 'wurde sonnig' },
      { jp: '公園', reading: 'こうえん', de: 'Park' },
      { jp: '近く', reading: 'ちかく', de: 'in der Nähe' },
    ],
    questions: [
      {
        id: 'krq-n5-2a',
        questionDe: 'Welcher Wochentag ist im Text?',
        choices: ['Montag', 'Mittwoch', 'Freitag'],
        answer: 'Montag',
        explanationDe: '„今日は月曜日です“ = Heute ist Montag.',
      },
      {
        id: 'krq-n5-2b',
        questionDe: 'Wie war das Wetter am Morgen?',
        choices: ['Sonnig', 'Regnerisch', 'Schnee'],
        answer: 'Regnerisch',
        explanationDe: '„朝は雨でした“ = Morgens hat es geregnet.',
      },
      {
        id: 'krq-n5-2c',
        questionDe: 'Wann ging die Person in den Park?',
        choices: ['Um 12 Uhr', 'Um 15 Uhr', 'Um 18 Uhr'],
        answer: 'Um 15 Uhr',
        explanationDe: '„午後三時“ = 3 Uhr nachmittags (15 Uhr).',
      },
    ],
  },
  {
    id: 'kr-n5-3',
    level: 'N5',
    title: '友[とも]だちと買[か]い物[もの]',
    genreDe: 'Einkaufen',
    textJp:
      '日曜日[にちようび]に友[とも]だちと大[おお]きい店[みせ]へ行[い]きました。私[わたし]は新[あたら]しい本[ほん]を二冊[にさつ]買[か]いました。白[しろ]いシャツは二千円[にせんえん]でした。',
    summaryDe: 'Einkaufsbummel mit einem Freund am Sonntag.',
    focusKanji: ['日', '友', '大', '店', '新', '本', '白', '円'],
    glossary: [
      { jp: '日曜日', reading: 'にちようび', de: 'Sonntag' },
      { jp: '店', reading: 'みせ', de: 'Geschäft / Laden' },
      { jp: '二冊', reading: 'にさつ', de: 'zwei (Bücher)' },
      { jp: '二千円', reading: 'にせんえん', de: '2.000 Yen' },
    ],
    questions: [
      {
        id: 'krq-n5-3a',
        questionDe: 'Wie viele Bücher hat der Erzähler gekauft?',
        choices: ['Eines', 'Zwei', 'Drei'],
        answer: 'Zwei',
        explanationDe: '„本を二冊買いました“ = kaufte zwei Bücher.',
      },
      {
        id: 'krq-n5-3b',
        questionDe: 'Welche Farbe hat das Hemd?',
        choices: ['Schwarz', 'Blau', 'Weiß'],
        answer: 'Weiß',
        explanationDe: '„白いシャツ“ = ein weißes Hemd.',
      },
      {
        id: 'krq-n5-3c',
        questionDe: 'Wie viel kostete das Hemd?',
        choices: ['1.000 Yen', '2.000 Yen', '3.000 Yen'],
        answer: '2.000 Yen',
        explanationDe: '„二千円でした“ = kostete 2.000 Yen.',
      },
    ],
  },
  {
    id: 'kr-n5-4',
    level: 'N5',
    title: '家族[かぞく]の晩[ばん]ごはん',
    genreDe: 'Familie',
    textJp:
      '母[はは]は毎日[まいにち]おいしい料理[りょうり]を作[つく]ります。今日[きょう]の夜[よる]は父[ちち]と魚[さかな]とご飯[はん]を食[た]べました。弟[おとうと]は水[みず]を二杯[にはい]飲[の]みました。',
    summaryDe: 'Gemeinsames Abendessen mit der Familie.',
    focusKanji: ['母', '父', '夜', '魚', '食', '水', '飲', '作'],
    glossary: [
      { jp: '料理', reading: 'りょうり', de: 'Essen / Gericht' },
      { jp: '魚', reading: 'さかな', de: 'Fisch' },
      { jp: '弟', reading: 'おとうと', de: 'jüngerer Bruder' },
      { jp: '二杯', reading: 'にはい', de: 'zwei Gläser' },
    ],
    questions: [
      {
        id: 'krq-n5-4a',
        questionDe: 'Wer kocht jeden Tag?',
        choices: ['Die Mutter', 'Der Vater', 'Der Bruder'],
        answer: 'Die Mutter',
        explanationDe: '„母は毎日おいしい料理を作ります“ = Die Mutter kocht jeden Tag lecker.',
      },
      {
        id: 'krq-n5-4b',
        questionDe: 'Was wurde heute Abend gegessen?',
        choices: ['Fleisch und Nudeln', 'Fisch und Reis', 'Brot und Käse'],
        answer: 'Fisch und Reis',
        explanationDe: '„魚とご飯“ = Fisch und Reis.',
      },
      {
        id: 'krq-n5-4c',
        questionDe: 'Wie viel Wasser trank der jüngere Bruder?',
        choices: ['Ein Glas', 'Zwei Gläser', 'Drei Gläser'],
        answer: 'Zwei Gläser',
        explanationDe: '„水を二杯飲みました“ = trank zwei Gläser Wasser.',
      },
    ],
  },
  {
    id: 'kr-n5-5',
    level: 'N5',
    title: '図書館[としょかん]の午後[ごご]',
    genreDe: 'Lernen',
    textJp:
      '学校[がっこう]の後[あと]で、静[しず]かな図書館[としょかん]へ行[い]きました。日本語[にほんご]の本[ほん]を一時間[いちじかん]読[よ]んで、新[あたら]しい漢字[かんじ]を十個[じゅっこ]書[か]きました。',
    summaryDe: 'Nach der Schule in der ruhigen Bibliothek lernen.',
    focusKanji: ['後', '語', '読', '書', '十', '時', '間', '本'],
    glossary: [
      { jp: '図書館', reading: 'としょかん', de: 'Bibliothek' },
      { jp: '静か', reading: 'しずか', de: 'ruhig / leise' },
      { jp: '一時間', reading: 'いちじかん', de: 'eine Stunde' },
    ],
    questions: [
      {
        id: 'krq-n5-5a',
        questionDe: 'Wohin ging die Person nach der Schule?',
        choices: ['Ins Kino', 'In die Bibliothek', 'Nach Hause'],
        answer: 'In die Bibliothek',
        explanationDe: '„学校の後で図書館へ行きました“.',
      },
      {
        id: 'krq-n5-5b',
        questionDe: 'Wie lange hat sie ein japanisches Buch gelesen?',
        choices: ['30 Minuten', '1 Stunde', '2 Stunden'],
        answer: '1 Stunde',
        explanationDe: '„一時間読んで“ = las eine Stunde lang.',
      },
      {
        id: 'krq-n5-5c',
        questionDe: 'Wie viele neue Kanji hat sie geschrieben?',
        choices: ['5', '10', '20'],
        answer: '10',
        explanationDe: '„新しい漢字を十個書きました“ = schrieb zehn neue Kanji.',
      },
    ],
  },
  {
    id: 'kr-n5-6',
    level: 'N5',
    title: '東京駅[とうきょうえき]のまわり',
    genreDe: 'Orientierung',
    textJp:
      '東京駅[とうきょうえき]の東[ひがし]には大[おお]きいホテルがあります。西[にし]には高[たか]いビルがたくさんあります。駅[えき]から北[きた]へ五分[ごふん]歩[ある]きます。そこに私[わたし]の会社[かいしゃ]があります。',
    summaryDe: 'Wegbeschreibung rund um den Bahnhof Tokio.',
    focusKanji: ['東', '西', '北', '高', '駅', '分', '歩', '社'],
    glossary: [
      { jp: '東', reading: 'ひがし', de: 'Osten' },
      { jp: '西', reading: 'にし', de: 'Westen' },
      { jp: '五分', reading: 'ごふん', de: 'fünf Minuten' },
      { jp: '会社', reading: 'かいしゃ', de: 'Firma / Büro' },
    ],
    questions: [
      {
        id: 'krq-n5-6a',
        questionDe: 'Was liegt östlich vom Bahnhof Tokio?',
        choices: ['Ein großes Hotel', 'Ein kleiner Park', 'Ein Fluss'],
        answer: 'Ein großes Hotel',
        explanationDe: '„東には大きいホテルがあります“.',
      },
      {
        id: 'krq-n5-6b',
        questionDe: 'In welcher Richtung liegen viele hohe Gebäude?',
        choices: ['Im Süden', 'Im Westen', 'Im Norden'],
        answer: 'Im Westen',
        explanationDe: '„西には高いビルがたくさんあります“.',
      },
      {
        id: 'krq-n5-6c',
        questionDe: 'Wie weit ist die Firma entfernt?',
        choices: ['5 Minuten zu Fuß', '15 Minuten zu Fuß', '10 Minuten mit dem Bus'],
        answer: '5 Minuten zu Fuß',
        explanationDe: '„北へ五分歩きます。そこに私の会社があります“ = 5 Minuten nach Norden gehen, dort ist die Firma.',
      },
    ],
  },
  {
    id: 'kr-n4-1',
    level: 'N4',
    title: '京都[きょうと]への旅行[りょこう]',
    genreDe: 'Reise',
    textJp:
      '来月[らいげつ]の休[やす]みに京都[きょうと]へ旅行[りょこう]します。もうホテルを予約[よやく]して、切符[きっぷ]も買[か]いました。古[ふる]いお寺[てら]をたくさん見[み]て、写真[しゃしん]を撮[と]る予定[よてい]です。',
    summaryDe: 'Reisevorbereitungen für den nächsten Monat in Kyoto.',
    focusKanji: ['来', '休', '旅', '予', '古', '見', '写', '真'],
    glossary: [
      { jp: '予約する', reading: 'よやくする', de: 'reservieren' },
      { jp: '切符', reading: 'きっぷ', de: 'Ticket / Fahrkarte' },
      { jp: '予定', reading: 'よてい', de: 'Plan' },
    ],
    questions: [
      {
        id: 'krq-n4-1a',
        questionDe: 'Wann findet die Reise nach Kyoto statt?',
        choices: ['Nächste Woche', 'Nächsten Monat', 'Nächstes Jahr'],
        answer: 'Nächsten Monat',
        explanationDe: '„来月の休みに“ = in den Ferien nächsten Monat.',
      },
      {
        id: 'krq-n4-1b',
        questionDe: 'Was wurde bereits erledigt?',
        choices: ['Hotel reserviert & Ticket gekauft', 'Nur der Koffer gepackt', 'Nichts'],
        answer: 'Hotel reserviert & Ticket gekauft',
        explanationDe: '„もうホテルを予約して、切符も買いました“.',
      },
      {
        id: 'krq-n4-1c',
        questionDe: 'Was ist in Kyoto geplant?',
        choices: ['Alte Tempel ansehen und fotografieren', 'Im Meer schwimmen', 'Einen Kurs besuchen'],
        answer: 'Alte Tempel ansehen und fotografieren',
        explanationDe: '„古いお寺をたくさん見て、写真を撮る予定です“.',
      },
    ],
  },
  {
    id: 'kr-n4-2',
    level: 'N4',
    title: '病院[びょういん]へ行[い]った日[ひ]',
    genreDe: 'Gesundheit',
    textJp:
      '昨日[きのう]の夜[よる]から頭[あたま]が痛[いた]くて、熱[ねつ]も少[すこ]しありました。今朝[けさ]は会社[かいしゃ]を休[やす]んで、駅[えき]の近[ちか]くの病院[びょういん]へ行[い]きました。薬[くすり]を飲[の]んで、家[いえ]で寝[ね]ます。',
    summaryDe: 'Ein freier Tag wegen Kopfschmerzen und Fieber.',
    focusKanji: ['頭', '痛', '少', '病', '院', '薬', '家', '寝'],
    glossary: [
      { jp: '頭が痛い', reading: 'あたまがいたい', de: 'Kopfschmerzen haben' },
      { jp: '熱', reading: 'ねつ', de: 'Fieber' },
      { jp: '病院', reading: 'びょういん', de: 'Krankenhaus / Klinik' },
      { jp: '薬', reading: 'くすり', de: 'Medizin' },
    ],
    questions: [
      {
        id: 'krq-n4-2a',
        questionDe: 'Welche Symptome hatte die Person seit gestern Abend?',
        choices: ['Kopfschmerzen und etwas Fieber', 'Nur Husten', 'Rückenschmerzen'],
        answer: 'Kopfschmerzen und etwas Fieber',
        explanationDe: '„頭が痛くて、熱も少しありました“.',
      },
      {
        id: 'krq-n4-2b',
        questionDe: 'Was hat sie heute Morgen gemacht?',
        choices: ['Sie ging zur Arbeit', 'Sie nahm frei und ging zur Klinik', 'Sie traf Freunde'],
        answer: 'Sie nahm frei und ging zur Klinik',
        explanationDe: '„会社を休んで、病院へ行きました“.',
      },
      {
        id: 'krq-n4-2c',
        questionDe: 'Was macht sie danach?',
        choices: ['Medizin nehmen und zu Hause schlafen', 'Sport treiben', 'Einkaufen gehen'],
        answer: 'Medizin nehmen und zu Hause schlafen',
        explanationDe: '„薬を飲んで、家で寝ます“.',
      },
    ],
  },
  {
    id: 'kr-n4-3',
    level: 'N4',
    title: '新[あたら]しいアルバイト',
    genreDe: 'Arbeit',
    textJp:
      '先週[せんしゅう]から駅[えき]のカフェで働[はたら]き始[はじ]めました。仕事[しごと]は忙[いそが]しいですが、店長[てんちょう]はとても親切[しんせつ]です。週末[しゅうまつ]は特[とく]にお客[きゃく]さんが多[おお]いです。',
    summaryDe: 'Die erste Woche im neuen Nebenjob im Café.',
    focusKanji: ['週', '働', '始', '仕', '事', '忙', '親', '切'],
    glossary: [
      { jp: '働き始める', reading: 'はたらきはじめる', de: 'anfangen zu arbeiten' },
      { jp: '店長', reading: 'てんちょう', de: 'Filialleiter/in' },
      { jp: '親切', reading: 'しんせつ', de: 'freundlich / hilfsbereit' },
    ],
    questions: [
      {
        id: 'krq-n4-3a',
        questionDe: 'Wo arbeitet die Person seit letzter Woche?',
        choices: ['In einem Café am Bahnhof', 'In einer Buchhandlung', 'Im Supermarkt'],
        answer: 'In einem Café am Bahnhof',
        explanationDe: '„先週から駅のカフェで働き始めました“.',
      },
      {
        id: 'krq-n4-3b',
        questionDe: 'Wie ist der/die Filialleiter/in?',
        choices: ['Streng', 'Sehr freundlich', 'Selten da'],
        answer: 'Sehr freundlich',
        explanationDe: '„店長はとても親切です“.',
      },
      {
        id: 'krq-n4-3c',
        questionDe: 'Wann kommen besonders viele Gäste?',
        choices: ['Am Montagmorgen', 'Am Wochenende', 'Spät in der Nacht'],
        answer: 'Am Wochenende',
        explanationDe: '„週末は特にお客さんが多いです“.',
      },
    ],
  },
  {
    id: 'kr-n4-4',
    level: 'N4',
    title: '日本語[にほんご]の勉強[べんきょう]方法[ほうほう]',
    genreDe: 'Lernen',
    textJp:
      '毎日[まいにち]十五分[じゅうごふん]だけ漢字[かんじ]を復習[ふくしゅう]しています。前[まえ]は難[むずか]しいと思[おも]いましたが、最近[さいきん]は少[すこ]しずつ読[よ]めるようになりました。続[つづ]けることが大切[たいせつ]です。',
    summaryDe: 'Warum kurzes tägliches Üben beim Kanji-Lernen hilft.',
    focusKanji: ['勉', '強', '方', '難', '思', '最', '続', '切'],
    glossary: [
      { jp: '復習', reading: 'ふくしゅう', de: 'Wiederholung' },
      { jp: '少しずつ', reading: 'すこしずつ', de: 'nach und nach' },
      { jp: '続ける', reading: 'つづける', de: 'weitermachen / dranbleiben' },
    ],
    questions: [
      {
        id: 'krq-n4-4a',
        questionDe: 'Wie lange wiederholt die Person täglich Kanji?',
        choices: ['15 Minuten', '45 Minuten', '2 Stunden'],
        answer: '15 Minuten',
        explanationDe: '„毎日十五分だけ“ = jeden Tag nur 15 Minuten.',
      },
      {
        id: 'krq-n4-4b',
        questionDe: 'Was hat sich in letzter Zeit verändert?',
        choices: ['Sie kann sie langsam besser lesen', 'Sie hat aufgehört', 'Es wurde schwerer'],
        answer: 'Sie kann sie langsam besser lesen',
        explanationDe: '„最近は少しずつ読めるようになりました“.',
      },
      {
        id: 'krq-n4-4c',
        questionDe: 'Was ist laut Text wichtig?',
        choices: ['Teure Bücher', 'Dranbleiben / weitermachen', 'Nur Grammatik'],
        answer: 'Dranbleiben / weitermachen',
        explanationDe: '„続けることが大切です“ = Dranbleiben ist wichtig.',
      },
    ],
  },
  {
    id: 'kr-n4-5',
    level: 'N4',
    title: '忘[わす]れた傘[かさ]',
    genreDe: 'Alltag',
    textJp:
      '朝[あさ]は雨[あめ]が降[ふ]っていたので、黒[くろ]い傘[かさ]を持[も]って出[で]かけました。でも、帰[かえ]りの電車[でんしゃ]の中[なか]に傘[かさ]を忘[わす]れてしまいました。明日[あした]、駅[えき]で聞[き]いてみます。',
    summaryDe: 'Ein vergessener Regenschirm im Abendzug.',
    focusKanji: ['降', '黒', '持', '出', '帰', '中', '明', '聞'],
    glossary: [
      { jp: '降る', reading: 'ふる', de: 'fallen (Regen/Schnee)' },
      { jp: '忘れる', reading: 'わすれる', de: 'vergessen' },
      { jp: '聞いてみる', reading: 'きいてみる', de: 'mal nachfragen' },
    ],
    questions: [
      {
        id: 'krq-n4-5a',
        questionDe: 'Welche Farbe hatte der Regenschirm?',
        choices: ['Rot', 'Blau', 'Schwarz'],
        answer: 'Schwarz',
        explanationDe: '„黒い傘“ = ein schwarzer Regenschirm.',
      },
      {
        id: 'krq-n4-5b',
        questionDe: 'Wo wurde der Schirm vergessen?',
        choices: ['Im Büro', 'Im Zug auf dem Heimweg', 'Im Restaurant'],
        answer: 'Im Zug auf dem Heimweg',
        explanationDe: '„帰りの電車の中に傘を忘れてしまいました“.',
      },
      {
        id: 'krq-n4-5c',
        questionDe: 'Was plant die Person morgen zu tun?',
        choices: ['Einen neuen kaufen', 'Am Bahnhof nachfragen', 'Den Zug nicht nehmen'],
        answer: 'Am Bahnhof nachfragen',
        explanationDe: '„明日、駅で聞いてみます“.',
      },
    ],
  },
  {
    id: 'kr-n4-6',
    level: 'N4',
    title: '週末[しゅうまつ]の料理[りょうり]',
    genreDe: 'Freizeit',
    textJp:
      '土曜日[どようび]の午後[ごご]、姉[あね]に教[おし]えてもらってカレーを作[つく]りました。野菜[やさい]を切[き]って、三十分[さんじゅっぷん]くらい煮[に]ました。とてもおいしかったので、また作[つく]りたいです。',
    summaryDe: 'Gemeinsam mit der älteren Schwester Curry kochen.',
    focusKanji: ['土', '曜', '姉', '教', '野', '菜', '切', '作'],
    glossary: [
      { jp: '教えてもらう', reading: 'おしえてもらう', de: 'sich zeigen/erklären lassen' },
      { jp: '野菜', reading: 'やさい', de: 'Gemüse' },
      { jp: '煮る', reading: 'にる', de: 'köcheln / kochen' },
    ],
    questions: [
      {
        id: 'krq-n4-6a',
        questionDe: 'Von wem hat sich die Person das Kochen zeigen lassen?',
        choices: ['Von der älteren Schwester', 'Vom Vater', 'Von einer Freundin'],
        answer: 'Von der älteren Schwester',
        explanationDe: '„姉に教えてもらって“ = ließ es sich von der älteren Schwester zeigen.',
      },
      {
        id: 'krq-n4-6b',
        questionDe: 'Was wurde gekocht?',
        choices: ['Ramen', 'Sushi', 'Curry'],
        answer: 'Curry',
        explanationDe: '„カレーを作りました“.',
      },
      {
        id: 'krq-n4-6c',
        questionDe: 'Wie lange hat es ungefähr geköchelt?',
        choices: ['10 Minuten', '30 Minuten', '1 Stunde'],
        answer: '30 Minuten',
        explanationDe: '„三十分くらい煮ました“.',
      },
    ],
  },
];
