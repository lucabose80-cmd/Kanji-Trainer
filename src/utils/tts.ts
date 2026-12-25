import { Capacitor, registerPlugin } from '@capacitor/core';
import { KanjiEntry, TtsSpeed } from '../types/kanji';

interface NativeTtsPlugin {
  speak(options: {
    text: string;
    lang?: string;
    rate?: number;
    pitch?: number;
  }): Promise<{ ok: boolean; interrupted?: boolean }>;
  stop(): Promise<{ ok: boolean }>;
  isAvailable(): Promise<{ ready: boolean; failed: boolean; japaneseAvailable: boolean }>;
}

const NativeTts = registerPlugin<NativeTtsPlugin>('NativeTts');

export type TtsBackend = 'native' | 'web' | 'needs_apk_update' | 'unavailable';

let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesListenerAttached = false;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let pendingSpeakTimer: ReturnType<typeof setTimeout> | null = null;

function isWebSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

function isNativeTtsAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('NativeTts');
}

export function getTtsBackend(): TtsBackend {
  if (isNativeTtsAvailable()) return 'native';
  if (Capacitor.isNativePlatform()) {
    return isWebSpeechSupported() ? 'web' : 'needs_apk_update';
  }
  return isWebSpeechSupported() ? 'web' : 'unavailable';
}

export function isTtsSupported(): boolean {
  const backend = getTtsBackend();
  return backend === 'native' || backend === 'web';
}

export function cleanTextForTts(raw: string): string {
  return raw
    .replace(/[()（）]/g, '')
    .replace(/\s*[・/]\s*/g, '、')
    .replace(/[＿_]{2,}/g, ' ')
    .replace(/[〜～]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatReadingsForTts(readings: string[], limit?: number): string {
  const list = typeof limit === 'number' ? readings.slice(0, limit) : readings;
  return list
    .map((r) => cleanTextForTts(r))
    .filter(Boolean)
    .join('、');
}

export function getKanjiReadingsSpeakText(
  kanji: Pick<KanjiEntry, 'char' | 'kunyomi' | 'onyomi' | 'words'>,
): string {
  const parts: string[] = [];
  if (kanji.kunyomi[0]) parts.push(cleanTextForTts(kanji.kunyomi[0]));
  if (kanji.onyomi[0]) parts.push(cleanTextForTts(kanji.onyomi[0]));
  if (parts.length > 0) return parts.join('、');
  return cleanTextForTts(kanji.words[0]?.reading || kanji.char);
}

function refreshVoices(): SpeechSynthesisVoice[] {
  if (!isWebSpeechSupported()) return [];
  try {
    const list = window.speechSynthesis.getVoices();
    if (list && list.length > 0) {
      cachedVoices = list;
    }
    if (!voicesListenerAttached && typeof window.speechSynthesis.addEventListener === 'function') {
      voicesListenerAttached = true;
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        try {
          const updated = window.speechSynthesis.getVoices();
          if (updated && updated.length > 0) cachedVoices = updated;
        } catch {
          // ignore
        }
      });
    }
  } catch {
    // ignore
  }
  return cachedVoices;
}

function pickJapaneseVoice(): SpeechSynthesisVoice | null {
  const voices = refreshVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang.toLowerCase() === 'ja-jp' && v.localService) ||
    voices.find((v) => v.lang.toLowerCase() === 'ja-jp') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('ja')) ||
    null
  );
}

export function unlockWebTts(): void {
  if (isNativeTtsAvailable() || !isWebSpeechSupported()) return;
  try {
    refreshVoices();
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  } catch {
    // ignore
  }
}

export function stopSpeaking(): void {
  if (pendingSpeakTimer) {
    clearTimeout(pendingSpeakTimer);
    pendingSpeakTimer = null;
  }
  if (isNativeTtsAvailable()) {
    void NativeTts.stop().catch(() => undefined);
    return;
  }
  if (!isWebSpeechSupported()) return;
  try {
    activeUtterance = null;
    window.speechSynthesis.cancel();
  } catch {
    // ignore speech cancel errors
  }
}

function speakWithWebSpeech(
  cleaned: string,
  rate: number,
  onEnd?: () => void,
): boolean {
  if (!isWebSpeechSupported()) return false;
  try {
    if (pendingSpeakTimer) {
      clearTimeout(pendingSpeakTimer);
      pendingSpeakTimer = null;
    }

    const doSpeak = () => {
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        const utterance = new SpeechSynthesisUtterance(cleaned);
        utterance.lang = 'ja-JP';
        const voice = pickJapaneseVoice();
        if (voice) utterance.voice = voice;
        utterance.rate = rate;
        utterance.pitch = 1.0;

        activeUtterance = utterance;
        utterance.onend = () => {
          if (activeUtterance === utterance) activeUtterance = null;
          onEnd?.();
        };
        utterance.onerror = () => {
          if (activeUtterance === utterance) activeUtterance = null;
          onEnd?.();
        };

        window.speechSynthesis.speak(utterance);
      } catch {
        activeUtterance = null;
        onEnd?.();
      }
    };

    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
      pendingSpeakTimer = setTimeout(() => {
        pendingSpeakTimer = null;
        doSpeak();
      }, 40);
    } else {
      doSpeak();
    }
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export function speakJapanese(
  text: string,
  speed: TtsSpeed = 'normal',
  onEnd?: () => void,
): boolean {
  const cleaned = cleanTextForTts(text);
  if (!cleaned) {
    onEnd?.();
    return false;
  }

  const rate = speed === 'slow' ? 0.72 : 0.96;

  if (isNativeTtsAvailable()) {
    void NativeTts.speak({
      text: cleaned,
      lang: 'ja-JP',
      rate,
      pitch: 1.0,
    })
      .catch(() => undefined)
      .finally(() => {
        onEnd?.();
      });
    return true;
  }

  if (isWebSpeechSupported()) {
    return speakWithWebSpeech(cleaned, rate, onEnd);
  }

  onEnd?.();
  return false;
}

export async function testJapaneseTts(
  speed: TtsSpeed = 'normal',
): Promise<{ ok: boolean; backend: TtsBackend; message: string }> {
  const sample = 'こんにちは！漢字の読み方を練習しましょう。';
  const backend = getTtsBackend();

  if (backend === 'needs_apk_update') {
    return {
      ok: false,
      backend,
      message:
        'Bitte installiere das neueste APK-Update über den App-Hub, damit die native Android-Sprachausgabe (ja-JP) aktiv wird.',
    };
  }

  if (backend === 'unavailable') {
    return {
      ok: false,
      backend,
      message: 'Dieser Browser unterstützt keine Sprachausgabe (Web Speech API).',
    };
  }

  if (backend === 'native') {
    try {
      const avail = await NativeTts.isAvailable();
      await NativeTts.speak({
        text: sample,
        lang: 'ja-JP',
        rate: speed === 'slow' ? 0.72 : 0.96,
        pitch: 1.0,
      });
      if (!avail.japaneseAvailable) {
        return {
          ok: true,
          backend,
          message:
            'Audio gesendet, aber ggf. fehlt die japanische Stimme (Android-Einstellungen → Sprachausgabe → Japanisch herunterladen).',
        };
      }
      return {
        ok: true,
        backend,
        message: 'Native Android-Sprachausgabe (ja-JP) läuft einwandfrei.',
      };
    } catch {
      return {
        ok: false,
        backend,
        message:
          'Native Sprachausgabe fehlgeschlagen. Prüfe in Android die Text-zu-Sprache-Einstellungen (Google Speech Services, Japanisch).',
      };
    }
  }

  const ok = speakJapanese(sample, speed);
  return {
    ok,
    backend,
    message: ok
      ? 'Browser-Sprachausgabe (ja-JP) wurde gestartet.'
      : 'Sprachausgabe konnte im Browser nicht gestartet werden.',
  };
}
