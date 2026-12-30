/** Lernstufe einer Aufgabe, klein oben rechts. Liegt in allen drei Trainern als gleiche Kopie. */
export function StageNote({ stage, subject }: { stage: number; subject: string }) {
  return (
    <div
      className={stage >= 5 ? 'stage-note full' : 'stage-note'}
      aria-label={`Lernstufe ${stage} von 5: ${subject}`}
      role="img"
    >
      Stufe {stage}/5
    </div>
  );
}
