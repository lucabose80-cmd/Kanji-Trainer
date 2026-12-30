import { useCallback, useMemo, useState } from 'react';
import { findLearningPause, LearningPause } from './learningPause';

const TALLY_KEY = 'catch_up_tally_v1';

/** Ergebnis des Aufholens nach einer Pause, nur auf diesem Gerät gespeichert. */
export interface CatchUpTally {
  /** Pause, zu der die Zahlen gehören. */
  lastDay: string;
  checked: number;
  kept: number;
  dismissed: boolean;
}

function loadTally(): CatchUpTally | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(TALLY_KEY) ?? 'null') as CatchUpTally | null;
    return typeof parsed?.lastDay === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

export interface CatchUp {
  pause: LearningPause | null;
  tally: CatchUpTally;
  update: (change: (tally: CatchUpTally) => CatchUpTally) => void;
}

export function useCatchUp(
  history: Record<string, { answered: number }>,
  lastActiveDate: string | null,
  today: string,
): CatchUp {
  const pause = useMemo(
    () => findLearningPause(history, lastActiveDate, today),
    [history, lastActiveDate, today],
  );
  const [stored, setStored] = useState(loadTally);
  const lastDay = pause?.lastDay ?? '';
  const update = useCallback(
    (change: (tally: CatchUpTally) => CatchUpTally) =>
      setStored((prev) => {
        const next = change(prev?.lastDay === lastDay ? prev : emptyTally(lastDay));
        try {
          localStorage.setItem(TALLY_KEY, JSON.stringify(next));
        } catch {
          // Ohne Speicher gelten die Zahlen nur bis zum Schließen.
        }
        return next;
      }),
    [lastDay],
  );
  return { pause, tally: stored?.lastDay === lastDay ? stored : emptyTally(lastDay), update };
}

function emptyTally(lastDay: string): CatchUpTally {
  return { lastDay, checked: 0, kept: 0, dismissed: false };
}

export function countCatchUpAnswer(ok: boolean): (tally: CatchUpTally) => CatchUpTally {
  return (tally) => ({ ...tally, checked: tally.checked + 1, kept: tally.kept + (ok ? 1 : 0) });
}
