import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface ResetProgressSectionProps {
  signedIn: boolean;
  onExportBackup: () => void;
  onReset: () => void;
}

/** Löschen erst nach einem zweiten, deutlich beschrifteten Schritt. */
export function ResetProgressSection({ signedIn, onExportBackup, onReset }: ResetProgressSectionProps) {
  const [asking, setAsking] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (asking) panelRef.current?.scrollIntoView({ block: 'nearest' });
  }, [asking]);

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="eyebrow">Von vorne anfangen</div>
      {!asking ? (
        <button type="button" className="btn-secondary" style={{ justifyContent: 'center' }} onClick={() => setAsking(true)}>
          <RotateCcw size={16} /> Fortschritt zurücksetzen
        </button>
      ) : (
        <div ref={panelRef} className="reset-panel stack" role="group" aria-label="Fortschritt zurücksetzen" style={{ gap: 12 }}>
          <div>
            <strong>Wirklich von vorne anfangen?</strong>
            <p className="muted" style={{ fontSize: '0.84rem', margin: '4px 0 0' }}>
              Kanji- und Bunpou-Trainer werden gemeinsam zurückgesetzt: gelernte Kanji, Grammatik, Vokabeln, Lese- und
              Hörübungen, Prüfungen, Tagesserie und Statistik. Deine Einstellungen bleiben.{' '}
              {signedIn
                ? 'Das gilt für alle Geräte, auf denen du angemeldet bist.'
                : 'Du bist nicht angemeldet. Der Bunpou-Trainer folgt deshalb erst, wenn du in beiden Apps angemeldet bist.'}
            </p>
          </div>
          <button type="button" className="btn-secondary" style={{ justifyContent: 'center' }} onClick={onExportBackup}>
            Vorher Backup dieser App speichern
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setAsking(false)}>
              Abbrechen
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => {
                setAsking(false);
                onReset();
              }}
            >
              Alles löschen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
