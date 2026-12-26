import { useMemo } from 'react';

export interface HistoryDayEntry {
  answered: number;
  correct: number;
}

interface WeeklySummaryStripProps {
  history: Record<string, HistoryDayEntry>;
  todayKey: string;
  dailyGoal: number;
}

const WEEKDAYS_DE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

function shiftDateKey(baseKey: string, deltaDays: number): string {
  const [y, m, d] = baseKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function getWeekdayLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return WEEKDAYS_DE[dt.getDay()] ?? '';
}

export function WeeklySummaryStrip({
  history,
  todayKey,
  dailyGoal,
}: WeeklySummaryStripProps) {
  const { days, totalAnswered, totalCorrect } = useMemo(() => {
    const goal = Math.max(1, dailyGoal);
    const list = [];
    let answeredSum = 0;
    let correctSum = 0;
    for (let i = -6; i <= 0; i++) {
      const key = shiftDateKey(todayKey, i);
      const entry = history[key];
      const answered = entry?.answered ?? 0;
      const correct = entry?.correct ?? 0;
      answeredSum += answered;
      correctSum += correct;
      list.push({
        key,
        label: i === 0 ? 'Heute' : getWeekdayLabel(key),
        answered,
        pct: Math.min(100, Math.round((answered / goal) * 100)),
        done: answered >= goal,
        isToday: i === 0,
      });
    }
    return { days: list, totalAnswered: answeredSum, totalCorrect: correctSum };
  }, [history, todayKey, dailyGoal]);

  const accuracy =
    totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : null;

  return (
    <section
      className="card"
      style={{ padding: '14px 16px', display: 'grid', gap: 10 }}
      aria-label="Rückblick der letzten 7 Tage"
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <strong style={{ fontSize: '0.88rem' }}>Letzte 7 Tage</strong>
        <span className="muted" style={{ fontSize: '0.8rem' }}>
          {accuracy === null
            ? 'Noch keine Antworten'
            : `${totalAnswered} geübt · ${accuracy} % richtig`}
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gap: 6,
          alignItems: 'end',
        }}
      >
        {days.map((day) => (
          <div
            key={day.key}
            style={{
              display: 'grid',
              gap: 4,
              justifyItems: 'center',
              textAlign: 'center',
            }}
            title={`${day.label}: ${day.answered} geübt`}
          >
            <div
              style={{
                width: '100%',
                maxWidth: 28,
                height: 36,
                borderRadius: 6,
                background: 'var(--surface-2, rgba(128,128,128,0.12))',
                display: 'flex',
                alignItems: 'flex-end',
                overflow: 'hidden',
                border: day.isToday ? '1px solid var(--accent)' : '1px solid transparent',
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: `${day.answered > 0 ? Math.max(14, day.pct) : 0}%`,
                  background: day.done
                    ? 'var(--matcha, var(--sage, var(--accent)))'
                    : 'var(--accent)',
                  borderRadius: '4px 4px 0 0',
                  transition: 'height 0.25s ease',
                }}
              />
            </div>
            <span
              className="muted"
              style={{
                fontSize: '0.68rem',
                fontWeight: day.isToday ? 700 : 500,
                color: day.isToday ? 'var(--ink, inherit)' : undefined,
              }}
            >
              {day.label}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
