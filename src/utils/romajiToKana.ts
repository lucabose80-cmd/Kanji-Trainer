const ROMAJI_TABLE: Record<string, string> = {
  // 4-char special
  xtsu: 'っ',
  ltsu: 'っ',
  // 3-char digraphs & Hepburn/Kunrei
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ', she: 'しぇ',
  sya: 'しゃ', syu: 'しゅ', syo: 'しょ', sye: 'しぇ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ', che: 'ちぇ',
  tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ', tye: 'ちぇ',
  cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ',
  pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
  rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ',
  zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
  dya: 'ぢゃ', dyu: 'ぢゅ', dyo: 'ぢょ',
  shi: 'し', chi: 'ち', tsu: 'つ',
  xtu: 'っ', ltu: 'っ',
  // 2-char digraphs / syllables
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ', je: 'じぇ',
  fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  sa: 'さ', si: 'し', su: 'す', se: 'せ', so: 'そ',
  ta: 'た', ti: 'ち', tu: 'つ', te: 'て', to: 'と',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', hu: 'ふ', he: 'へ', ho: 'ほ', fu: 'ふ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wi: 'ゐ', we: 'ゑ', wo: 'を',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  za: 'ざ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ', ji: 'じ',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  va: 'ゔぁ', vi: 'ゔぃ', vu: 'ゔ', ve: 'ゔぇ', vo: 'ゔぉ',
  xa: 'ぁ', xi: 'ぃ', xu: 'ぅ', xe: 'ぇ', xo: 'ぉ',
  la: 'ぁ', li: 'ぃ', lu: 'ぅ', le: 'ぇ', lo: 'ぉ',
  nn: 'ん',
  "n'": 'ん',
  // 1-char vowels & punctuation
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  '-': 'ー',
  '.': '。',
  ',': '、',
  '?': '？',
  '!': '！',
};

const VOWELS = new Set(['a', 'i', 'u', 'e', 'o']);

function isAsciiLetter(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (code >= 97 && code <= 122) || (code >= 65 && code <= 90);
}

/**
 * Converts Romaji segments inside a string into Hiragana live while typing.
 * Leaves incomplete trailing buffers (e.g. "t", "sh", "ts", single trailing "n") untouched.
 */
export function convertRomajiToHiragana(input: string, finalize = false): string {
  let result = '';
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    const lower = ch.toLowerCase();

    // Non-ASCII characters (already Japanese etc.) pass straight through
    if (!isAsciiLetter(ch) && ch !== '-' && ch !== '.' && ch !== ',' && ch !== '?' && ch !== '!' && ch !== "'") {
      result += ch;
      i += 1;
      continue;
    }

    // Handle nn / n' / n + consonant
    if (lower === 'n') {
      const next = input[i + 1]?.toLowerCase() ?? '';
      if (next === 'n' || next === "'") {
        result += 'ん';
        i += 2;
        continue;
      }
      if (next === '') {
        if (finalize) {
          result += 'ん';
        } else {
          result += ch;
        }
        i += 1;
        continue;
      }
      if (!VOWELS.has(next) && next !== 'y') {
        result += 'ん';
        i += 1;
        continue;
      }
    }

    // Handle "tch" -> "っち" buffer
    if (lower === 't' && input.slice(i, i + 3).toLowerCase() === 'tch') {
      result += 'っ';
      i += 1;
      continue;
    }

    // Handle doubled consonant -> small tsu (っ)
    if (
      isAsciiLetter(ch) &&
      !VOWELS.has(lower) &&
      lower !== 'n' &&
      i + 1 < input.length &&
      input[i + 1].toLowerCase() === lower
    ) {
      result += 'っ';
      i += 1;
      continue;
    }

    // Longest match 4 -> 1
    let matched = false;
    for (let len = 4; len >= 1; len -= 1) {
      if (i + len > input.length) continue;
      const chunk = input.slice(i, i + len).toLowerCase();
      if (Object.prototype.hasOwnProperty.call(ROMAJI_TABLE, chunk)) {
        // Avoid turning standalone apostrophe outside n'
        result += ROMAJI_TABLE[chunk];
        i += len;
        matched = true;
        break;
      }
    }

    if (!matched) {
      result += ch;
      i += 1;
    }
  }

  return result;
}

/**
 * Flushes any trailing standalone "n" to "ん" on submission.
 */
export function finalizeRomaji(input: string): string {
  return convertRomajiToHiragana(input, true);
}

/**
 * Converts Katakana characters (U+30A1..U+30F6) to Hiragana (U+3041..U+3096).
 */
export function katakanaToHiragana(input: string): string {
  return input.replace(/[\u30a1-\u30f6]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0x60),
  );
}
