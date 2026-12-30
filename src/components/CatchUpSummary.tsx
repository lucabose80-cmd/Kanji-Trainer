import type { ReactNode } from 'react';

interface CatchUpSummaryProps {
  answered: number;
  correct: number;
  forgotten: string[];
  renderLabel?: (label: string) => ReactNode;
  pendingCount: number;
  onContinue: () => void;
  onExit: () => void;
}

/** Abschluss einer Aufhol-Runde: was noch sitzt und was wieder in die Wiederholung kommt. */
export function CatchUpSummary({ answered, correct, forgotten, renderLabel, pendingCount, onContinue, onExit }: CatchUpSummaryProps) {
  return (
    <div className="card stack" style={{ alignItems: 'center', textAlign: 'center' }}>
      <h1 style={{ fontSize: '1.5rem' }}>
        {correct} von {answered} sitzen noch
      </h1>
      {forgotten.length > 0 && (
        <div className="stack" style={{ gap: 8, alignItems: 'center' }}>
          <p className="muted" style={{ margin: 0 }}>Kommt wieder in die Wiederholung:</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            {forgotten.map((label) => (
              <span key={label} className="badge" style={{ background: 'var(--surface-2)', whiteSpace: 'normal' }}>
                {renderLabel ? renderLabel(label) : label}
              </span>
            ))}
          </div>
        </div>
      )}
      <p className="muted" style={{ margin: 0 }}>
        {pendingCount > 0 ? `Noch ${pendingCount} zu prüfen.` : 'Damit ist alles geprüft.'}
      </p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button type="button" className={pendingCount > 0 ? 'btn-secondary' : 'btn-primary'} onClick={onExit}>
          Zur Startseite
        </button>
        {pendingCount > 0 && (
          <button type="button" className="btn-primary" onClick={onContinue}>
            Weiter prüfen
          </button>
        )}
      </div>
    </div>
  );
}
