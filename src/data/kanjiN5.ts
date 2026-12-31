import { KanjiEntry } from '../types/kanji';

type RawKanji = [
  string, // char
  KanjiEntry['category'],
  string, // meanings pipe-separated
  string, // onyomi pipe-separated
  string, // kunyomi pipe-separated
  number, // strokes
  string, // mnemonicDe
  string, // wordJp:reading:de;...
];

function hydrate(level: 'N5' | 'N4', rows: RawKanji[]): KanjiEntry[] {
  return rows.map(([char, category, m, on, kun, strokes, mnemonicDe, wordsRaw]) => ({
    char,
    level,
    category,
    meaningDe: m.split('|').filter(Boolean),
    onyomi: on ? on.split('|').filter(Boolean) : [],
    kunyomi: kun ? kun.split('|').filter(Boolean) : [],
    strokes,
    mnemonicDe,
    words: wordsRaw
      .split(';')
      .filter(Boolean)
      .map((w) => {
        const [jp, reading, de] = w.split(':');
        return { jp, reading, de };
      }),
  }));
}

export const KANJI_N5: KanjiEntry[] = hydrate('N5', [
  ['一', 'basics', 'Eins', 'イチ|イツ', 'ひと(つ)', 1, 'Ein einziger waagerechter Strich.', '一つ:ひとつ:eins;一日:いちにち:ein Tag'],
  ['二', 'basics', 'Zwei', 'ニ', 'ふた(つ)', 2, 'Zwei parallele Striche.', '二つ:ふたつ:zwei;二月:にがつ:Februar'],
  ['三', 'basics', 'Drei', 'サン', 'みっ(つ)', 3, 'Drei Striche untereinander.', '三つ:みっつ:drei;三月:さんがつ:März'],
  ['四', 'basics', 'Vier', 'シ', 'よん|よっ(つ)', 5, 'Ein Kasten mit zwei Beinen darin.', '四つ:よっつ:vier;四月:しがつ:April'],
  ['五', 'basics', 'Fünf', 'ゴ', 'いつ(つ)', 4, 'Fünf gekreuzte Balken.', '五つ:いつつ:fünf;五月:ごがつ:Mai'],
  ['六', 'basics', 'Sechs', 'ロク', 'むっ(つ)', 4, 'Ein Dach auf zwei Füßen.', '六つ:むっつ:sechs;六月:ろくがつ:Juni'],
  ['七', 'basics', 'Sieben', 'シチ', 'なな(つ)', 2, 'Ein umgedrehter Siebener.', '七つ:ななつ:sieben;七月:しちがつ:Juli'],
  ['八', 'basics', 'Acht', 'ハチ', 'やっ(つ)', 2, 'Zwei sich öffnende Striche wie ein Vulkan.', '八つ:やっつ:acht;八月:はちがつ:August'],
  ['九', 'basics', 'Neun', 'キュウ|ク', 'ここの(つ)', 2, 'Wie ein kleiner Haken.', '九つ:ここのつ:neun;九月:くがつ:September'],
  ['十', 'basics', 'Zehn', 'ジュウ', 'とお', 2, 'Ein Kreuz zählt als zehn.', '十:じゅう:zehn;十月:じゅうがつ:Oktober'],
  ['百', 'basics', 'Hundert', 'ヒャク', '', 6, 'Eins (一) über Weiß (白).', '百:ひゃく:hundert;三百:さんびゃく:dreihundert'],
  ['千', 'basics', 'Tausend', 'セン', 'ち', 3, 'Ein Strich über der Zehn.', '千:せん:tausend;二千:にせん:zweitausend'],
  ['万', 'basics', 'Zehntausend', 'マン|バン', '', 3, 'Die große japanische Zähleinheit.', '一万:いちまん:zehntausend'],
  ['円', 'basics', 'Yen|Kreis', 'エン', '', 4, 'Wie ein offener Münzkreis.', '百円:ひゃくえん:100 Yen'],
  ['日', 'time', 'Tag|Sonne', 'ニチ|ジツ', 'ひ|か', 4, 'Ein Sonnenfenster mit Balken.', '日本:にほん:Japan;毎日:まいにち:jeden Tag'],
  ['本', 'basics', 'Buch|Ursprung', 'ホン', 'もと', 5, 'Ein Baum (木) mit Markierung an der Wurzel.', '本:ほん:Buch;日本:にほん:Japan'],
  ['月', 'time', 'Monat|Mond', 'ゲツ|ガツ', 'つき', 4, 'Die Sichel des Mondes.', '月曜日:げつようび:Montag;今月:こんげつ:dieser Monat'],
  ['火', 'nature', 'Feuer', 'カ', 'ひ', 4, 'Zwei Funken neben einer Flamme.', '火曜日:かようび:Dienstag;花火:はなび:Feuerwerk'],
  ['水', 'nature', 'Wasser', 'スイ', 'みず', 4, 'Ein Fluss mit Spritzern links und rechts.', '水曜日:すいようび:Mittwoch;水:みず:Wasser'],
  ['木', 'nature', 'Baum|Holz', 'モク|ボク', 'き', 4, 'Ein Stamm mit Ästen und Wurzeln.', '木曜日:もくようび:Donnerstag;木:き:Baum'],
  ['金', 'nature', 'Gold|Geld', 'キン|コン', 'かね', 8, 'Ein Schatz unter einem Dach.', 'お金:おかね:Geld;金曜日:きんようび:Freitag'],
  ['土', 'nature', 'Erde|Boden', 'ド|ト', 'つち', 3, 'Ein Pflänzchen im Erdboden.', '土曜日:どようび:Samstag;土:つち:Erde'],
  ['年', 'time', 'Jahr', 'ネン', 'とし', 6, 'Eine Ernte im Jahr.', '今年:ことし:dieses Jahr;来年:らいねん:nächstes Jahr'],
  ['時', 'time', 'Zeit|Stunde', 'ジ', 'とき', 10, 'Sonne (日) + Tempel (寺) misst die Zeit.', '時間:じかん:Zeit;一時:いちじ:1 Uhr'],
  ['間', 'time', 'Zwischenraum|Zeitraum', 'カン|ケン', 'あいだ|ま', 12, 'Sonne (日) scheint durch ein Tor (門).', '時間:じかん:Zeitspanne;間:あいだ:zwischen'],
  ['毎', 'time', 'Jeder|Immer', 'マイ', 'ごと', 6, 'Jeden Tag wie eine Mutter (母) für ihr Kind.', '毎日:まいにち:jeden Tag;毎朝:まいあさ:jeden Morgen'],
  ['今', 'time', 'Jetzt', 'コン', 'いま', 4, 'Ein Dach über dem jetzigen Moment.', '今:いま:jetzt;今日:きょう:heute'],
  ['朝', 'time', 'Morgen', 'チョウ', 'あさ', 12, 'Sonne geht auf, Mond geht unter.', '朝:あさ:Morgen;今朝:けさ:heute Morgen'],
  ['昼', 'time', 'Mittag', 'チュウ', 'ひる', 9, 'Sonne steht hoch am Tag.', '昼:ひる:Mittag;昼ごはん:ひるごはん:Mittagessen'],
  ['晩', 'time', 'Abend', 'バン', '', 12, 'Wenn die Sonne (日) verschwindet.', '晩:ばん:Abend;晩ごはん:ばんごはん:Abendessen'],
  ['週', 'time', 'Woche', 'シュウ', '', 11, 'Bewegung (辶) im Kreis einer Woche.', '今週:こんしゅう:diese Woche;来週:らいしゅう:nächste Woche'],
  ['前', 'time', 'Vor|Vorne', 'ゼン', 'まえ', 9, 'Vorwärts vor dem Schneiden.', '前に:まえに:bevor;名前:なまえ:Name'],
  ['後', 'time', 'Nach|Hinten', 'ゴ|コウ', 'あと|うし(ろ)|のち', 9, 'Langsam hinterher gehen.', '後で:あとで:später;後ろ:うしろ:hinten;後ほど:のちほど:nachher (höflich)'],
  ['早', 'time', 'Früh', 'ソウ', 'はや(い)', 6, 'Sonne (日) steht ganz früh über dem Horizont (十).', '早い:はやい:früh;朝早く:あさはやく:früh am Morgen'],
  ['人', 'people', 'Person|Mensch', 'ジン|ニン', 'ひと', 2, 'Ein Mensch, der auf zwei Beinen geht.', '人:ひと:Person;日本人:にほんじん:Japaner'],
  ['男', 'people', 'Mann', 'ダン|ナン', 'おとこ', 7, 'Kraft (力) auf dem Reisfeld (田).', '男:おとこ:Mann;男の人:おとこのひと:Mann'],
  ['女', 'people', 'Frau', 'ジョ|ニョ', 'おんな', 3, 'Eine anmutige sitzende Gestalt.', '女:おんな:Frau;女の人:おんなのひと:Frau'],
  ['子', 'people', 'Kind', 'シ|ス', 'こ', 3, 'Ein kleines Kind mit offenen Armen.', '子供:こども:Kind;女の子:おんなのこ:Mädchen'],
  ['父', 'people', 'Vater', 'フ', 'ちち', 4, 'Gekreuzte Werkzeuge / Schnurrbart.', '父:ちち:mein Vater;お父さん:おとうさん:Vater'],
  ['母', 'people', 'Mutter', 'ボ', 'はは', 5, 'Eine Mutter, die ihr Kind hält.', '母:はは:meine Mutter;お母さん:おかあさん:Mutter'],
  ['友', 'people', 'Freund', 'ユウ', 'とも', 4, 'Zwei Hände reichen einander.', '友達:ともだち:Freund;友人:ゆうじん:Freund'],
  ['私', 'people', 'Ich|Privat', 'シ', 'わたし', 7, 'Mein eigenes Getreide (禾) auf meiner Seite.', '私:わたし:ich;私立:しりつ:privat'],
  ['先', 'people', 'Vorher|Zuerst', 'セン', 'さき', 6, 'Beine, die zuerst loslaufen.', '先生:せんせい:Lehrer;先週:せんしゅう:letzte Woche'],
  ['生', 'people', 'Leben|Geboren', 'セイ|ショウ', 'い(きる)|う(まれる)|なま|は(える)', 5, 'Ein Spross wächst aus der Erde.', '学生:がくせい:Student;先生:せんせい:Lehrer;生ビール:なまびーる:frisch gezapftes Bier;生える:はえる:wachsen (Haare, Zähne, Pflanzen)'],
  ['学', 'society', 'Lernen|Schule', 'ガク', 'まな(ぶ)', 8, 'Ein Kind (子) unter dem Dach des Wissens.', '学校:がっこう:Schule;学生:がくせい:Student'],
  ['校', 'society', 'Schule', 'コウ', '', 10, 'Holz (木) für die Schulbank.', '学校:がっこう:Schule;高校:こうこう:Oberschule'],
  ['語', 'society', 'Sprache|Wort', 'ゴ', 'かた(る)', 14, 'Worte (言) für fünf (五) Münder (口).', '日本語:にほんご:Japanisch;英語:えいご:Englisch'],
  ['電', 'society', 'Strom|Elektrizität', 'デン', '', 13, 'Regen (雨) mit einem Blitz darunter.', '電車:でんしゃ:Zug;電話:でんわ:Telefon'],
  ['車', 'society', 'Auto|Wagen', 'シャ', 'くるま', 7, 'Ein Wagenrad von oben betrachtet.', '車:くるま:Auto;電車:でんしゃ:Zug'],
  ['駅', 'society', 'Bahnhof', 'エキ', '', 14, 'Ein Pferd (馬) macht Halt an der Station.', '駅:えき:Bahnhof;東京駅:とうきょうえき:Bahnhof Tokio'],
  ['店', 'society', 'Laden|Geschäft', 'テン', 'みせ', 8, 'Ein Stand unter einem Dach (广).', '店:みせ:Laden;喫茶店:きっさてん:Café'],
  ['家', 'society', 'Haus|Zuhause', 'カ|ケ', 'いえ|うち|や', 10, 'Unter dem Dach wohnt ein Schwein (豕).', '家:いえ:Haus;家族:かぞく:Familie;家賃:やちん:Miete'],
  ['会', 'society', 'Treffen|Versammlung', 'カイ|エ', 'あ(う)', 6, 'Menschen treffen sich unter einem Dach.', '会社:かいしゃ:Firma;会う:あう:treffen'],
  ['社', 'society', 'Firma|Schrein', 'シャ', '', 7, 'Altar (示) auf der Erde (土).', '会社:かいしゃ:Firma;社員:しゃいん:Angestellter'],
  ['国', 'society', 'Land', 'コク', 'くに', 8, 'Ein Juwel (玉) innerhalb von Grenzen (囗).', '国:くに:Land;外国:がいこく:Ausland'],
  ['東', 'society', 'Osten', 'トウ', 'ひがし', 8, 'Sonne (日) scheint durch einen Baum (木).', '東京:とうきょう:Tokio;東:ひがし:Osten'],
  ['京', 'society', 'Hauptstadt', 'キョウ|ケイ', '', 8, 'Ein hohes Stadttor.', '東京:とうきょう:Tokio;京都:きょうと:Kyoto'],
  ['上', 'basics', 'Oben|Hinauf', 'ジョウ', 'うえ|あ(がる)|のぼ(る)|うわ', 3, 'Ein Zeiger über der Linie.', '上:うえ:oben;上手:じょうず:geschickt;上着:うわぎ:Jacke;上る:のぼる:hinaufgehen'],
  ['下', 'basics', 'Unten|Hinunter', 'カ|ゲ', 'した|さ(がる)|くだ(る)|お(りる)', 3, 'Ein Zeiger unter der Linie.', '下:した:unten;地下鉄:ちかてつ:U-Bahn;下る:くだる:hinuntergehen;下りる:おりる:hinuntersteigen'],
  ['中', 'basics', 'Mitte|Innen', 'チュウ', 'なか', 4, 'Ein Strich genau durch die Mitte.', '中:なか:innen;中国:ちゅうごく:China'],
  ['外', 'basics', 'Außen|Fremd', 'ガイ|ゲ', 'そと|はず(す)', 5, 'Draußen am Abend (夕).', '外:そと:draußen;外国:がいこく:Ausland;外す:はずす:abnehmen (Brille, Deckel)'],
  ['大', 'basics', 'Groß', 'ダイ|タイ', 'おお(きい)', 3, 'Ein Mensch mit weit ausgestreckten Armen.', '大きい:おおきい:groß;大学:だいがく:Universität'],
  ['小', 'basics', 'Klein', 'ショウ', 'ちい(さい)|こ', 3, 'Etwas Kleines in drei Stücke geteilt.', '小さい:ちいさい:klein;小学校:しょうがっこう:Grundschule;小鳥:ことり:Vögelchen'],
  ['高', 'basics', 'Hoch|Teuer', 'コウ', 'たか(い)', 10, 'Ein hoher Turm mit Dach.', '高い:たかい:hoch/teuer;高校:こうこう:Oberschule'],
  ['安', 'basics', 'Günstig|Sicher', 'アン', 'やす(い)', 6, 'Eine Frau (女) unter einem Dach (宀) bringt Frieden.', '安い:やすい:günstig;安心:あんしん:beruhigt'],
  ['新', 'basics', 'Neu', 'シン', 'あたら(しい)|あら(た)', 13, 'Frisches Holz mit der Axt schneiden.', '新しい:あたらしい:neu;新聞:しんぶん:Zeitung;新た:あらた:neuartig / erneut'],
  ['古', 'basics', 'Alt', 'コ', 'ふる(い)', 5, 'Zehn (十) Münder (口) erzählen alte Geschichten.', '古い:ふるい:alt;中古:ちゅうこ:gebraucht'],
  ['天', 'nature', 'Himmel', 'テン', 'あま', 4, 'Über dem Großen (大) liegt der Himmel.', '天気:てんき:Wetter;天国:てんごく:Himmel'],
  ['気', 'nature', 'Luft|Geist|Gefühl', 'キ|ケ', '', 6, 'Dampf steigt über dem Reis auf.', '天気:てんき:Wetter;元気:げんき:gesund'],
  ['雨', 'nature', 'Regen', 'ウ', 'あめ', 8, 'Regentropfen fallen vom Himmel.', '雨:あめ:Regen;大雨:おおあめ:starker Regen'],
  ['食', 'actions', 'Essen', 'ショク', 'た(べる)|く(う)', 9, 'Ein Dach über einer Schüssel Reis.', '食べる:たべる:essen;食事:しょくじ:Mahlzeit;食う:くう:essen (salopp)'],
  ['飲', 'actions', 'Trinken', 'イン', 'の(む)', 12, 'Essen-Radikal (飠) + offener Mund (欠).', '飲む:のむ:trinken;飲み物:のみもの:Getränk'],
  ['行', 'actions', 'Gehen|Fahren', 'コウ|ギョウ', 'い(く)|おこな(う)', 6, 'Eine Straßenkreuzung.', '行く:いく:gehen;旅行:りょこう:Reise;行う:おこなう:durchführen'],
  ['来', 'actions', 'Kommen', 'ライ', 'く(る)', 7, 'Jemand kommt den Weg entlang.', '来る:くる:kommen;来週:らいしゅう:nächste Woche'],
  ['見', 'actions', 'Sehen|Schauen', 'ケン', 'み(る)', 7, 'Ein Auge (目) auf zwei Beinen (儿).', '見る:みる:sehen;見せる:みせる:zeigen'],
  ['聞', 'actions', 'Hören|Fragen', 'ブン', 'き(く)', 14, 'Ein Ohr (耳) lauscht am Tor (門).', '聞く:きく:hören/fragen;新聞:しんぶん:Zeitung'],
  ['読', 'actions', 'Lesen', 'ドク', 'よ(む)', 14, 'Worte (言) laut vorlesen.', '読む:よむ:lesen;読書:どくしょ:Lesen'],
  ['書', 'actions', 'Schreiben', 'ショ', 'か(く)', 10, 'Ein Pinsel schreibt auf Papier.', '書く:かく:schreiben;図書館:としょかん:Bibliothek'],
  ['話', 'actions', 'Sprechen|Gespräch', 'ワ', 'はな(す)|はなし', 13, 'Worte (言) aus der Zunge (舌).', '話す:はなす:sprechen;電話:でんわ:Telefon'],
  ['買', 'actions', 'Kaufen', 'バイ', 'か(う)', 12, 'Ein Netz (罒) fängt Muschelgeld (貝).', '買う:かう:kaufen;買い物:かいもの:Einkauf'],
]);
