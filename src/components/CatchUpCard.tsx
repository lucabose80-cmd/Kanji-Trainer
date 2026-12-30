import { History } from 'lucide-react';
import { CatchUp } from '../utils/useCatchUp';

interface CatchUpCardProps {
  catchUp: CatchUp;
  /** Noch nicht geprüft, z. B. „84 Kanji und 120 Wörter“. */
  pendingText: string;
  pendingCount: number;
  onStart: () => void;
}

/** Angebot auf der Startseite nach einer langen Pause, später mit dem bisherigen Ergebnis. */
export function CatchUpCard({ catchUp: { pause, tally, update }, pendingText, pendingCount, onStart }: CatchUpCardProps) {
  if (!pause || tally.dismissed || (pendingCount === 0 && tally.checked === 0)) return null;
  const started = tally.checked > 0;
  const percent = started ? Math.round((tally.kept / tally.checked) * 100) : 0;

  return (
    <section className="card stack" style={{ gap: 12 }}>
      <div>
        <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <History size={14} /> Aufholen nach {pause.days} Tagen Pause
        </span>
        <h2 style={{ margin: '4px 0 0', fontSize: '1.15rem' }}>
          {started
            ? `${tally.kept} von ${tally.checked} sitzen noch (${percent} %)`
            : 'Willkommen zurück! Was kannst du noch?'}
        </h2>
      </div>
      {started && (
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${percent}%` }} />
        </div>
      )}
      <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
        {pendingCount === 0
          ? 'Alles geprüft. Was nicht mehr saß, kommt in den nächsten Tagen wieder dran.'
          : started
            ? `Noch offen: ${pendingText}.`
            : `Vor der Pause konntest du ${pendingText}. Prüfe sie in kurzen Runden. Was nicht mehr sitzt, kommt wieder in die Wiederholung.`}
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {pendingCount > 0 && (
          <button type="button" className="btn-primary" onClick={onStart}>
            {started ? 'Weiter prüfen' : 'Jetzt prüfen'}
          </button>
        )}
        <button
          type="button"
          className={pendingCount > 0 ? 'btn-secondary' : 'btn-primary'}
          onClick={() => update((prev) => ({ ...prev, dismissed: true }))}
        >
          {pendingCount > 0 ? 'Ausblenden' : 'Fertig'}
        </button>
      </div>
    </section>
  );
}
