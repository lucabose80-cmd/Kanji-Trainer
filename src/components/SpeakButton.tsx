import { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { TtsSpeed } from '../types/kanji';
import { getTtsBackend, speakJapanese, stopSpeaking } from '../utils/tts';

interface SpeakButtonProps {
  text: string;
  speed?: TtsSpeed;
  label?: string;
  compact?: boolean;
}

export function SpeakButton({ text, speed = 'normal', label, compact = false }: SpeakButtonProps) {
  const [speaking, setSpeaking] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const startedRef = useRef(false);
  const backend = getTtsBackend();

  useEffect(() => {
    return () => {
      if (startedRef.current) {
        stopSpeaking();
        startedRef.current = false;
      }
    };
  }, []);

  if (backend === 'unavailable') return null;

  const handleSpeak = () => {
    if (backend === 'needs_apk_update') {
      setHint('APK-Update im App-Hub nötig');
      setTimeout(() => setHint(null), 3500);
      return;
    }
    setHint(null);
    setSpeaking(true);
    startedRef.current = true;
    const ok = speakJapanese(text, speed, () => {
      startedRef.current = false;
      setSpeaking(false);
    });
    if (!ok) {
      startedRef.current = false;
      setSpeaking(false);
    }
  };

  if (compact) {
    return (
      <button
        type="button"
        className="icon-btn"
        style={{ flexShrink: 0 }}
        aria-label={`Vorlesen: ${text}`}
        onClick={handleSpeak}
        title={
          hint ??
          (backend === 'needs_apk_update'
            ? 'APK-Update für native Sprachausgabe (ja-JP) nötig'
            : speed === 'slow'
              ? 'Langsam vorlesen (ja-JP)'
              : 'Vorlesen (ja-JP)')
        }
      >
        <Volume2 size={18} color={speaking ? 'var(--accent)' : undefined} />
      </button>
    );
  }

  return (
    <button
      type="button"
      className="btn-secondary"
      onClick={handleSpeak}
      aria-label={`Vorlesen: ${text}`}
      title={hint ?? (backend === 'needs_apk_update' ? 'APK-Update für native Sprachausgabe nötig' : undefined)}
      style={{ minHeight: 38, padding: '0 12px', fontSize: '0.84rem' }}
    >
      <Volume2 size={16} color={speaking ? 'var(--accent)' : undefined} />
      <span>{hint ?? label ?? (speed === 'slow' ? 'Langsam' : 'Anhören')}</span>
    </button>
  );
}
