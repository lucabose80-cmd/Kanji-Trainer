import { useMemo } from 'react';
import { UserState } from '../types/kanji';
import { examReadiness, GrammarAppReadiness, toPercent } from '../utils/examReadiness';

interface ExamReadinessCardProps {
  progress: UserState['progress'];
  vocabKnowledge: UserState['vocabKnowledge'];
  /** Progress from the Bunpou-Trainer; null until it has been synced. */
  other: GrammarAppReadiness | null;
}

export function ExamReadinessCard({ progress, vocabKnowledge, other }: ExamReadinessCardProps) {
  const levels = useMemo(
    () =>
      (['N5', 'N4'] as const).map((level) => ({
        level,
        ...examReadiness(level, { progress, vocabKnowledge }, other),
      })),
    [progress, vocabKnowledge, other],
  );

  return (
    <section className="card stack" style={{ gap: 12 }}>
      <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Bereit für den JLPT</h2>
      {levels.map(({ level, percent, kanji, vocab }) => (
        <div key={level} className="readiness-row">
          <span className={`badge ${level === 'N5' ? 'badge-n5' : 'badge-n4'}`}>{level}</span>
          <div
            className="progress-track"
            role="progressbar"
            aria-label={`Bereit für ${level}`}
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="progress-fill done" style={{ width: `${percent}%` }} />
          </div>
          <strong>{percent} %</strong>
          <span className="muted">
            Kanji {kanji.done}/{kanji.total} · Vokabeln {vocab.done}/{vocab.total}
            {other &&
              ` · Grammatik ${toPercent(other[level].grammar)} % · Lesen ${toPercent(other[level].reading)} % · Hören ${toPercent(other[level].listening)} %`}
          </span>
        </div>
      ))}
      <p className="muted" style={{ margin: 0, fontSize: '0.8rem' }}>
        {other
          ? 'Schätzung aus Kanji-Trainer und Bunpou-Trainer.'
          : 'Grammatik, Lesen und Hören fehlen noch. Melde dich in beiden Apps mit demselben Konto an und öffne den Bunpou-Trainer einmal.'}
      </p>
    </section>
  );
}
