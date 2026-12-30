import { describe, expect, it } from 'vitest';
import { findLearningPause } from '../learningPause';

const days = (...keys: string[]) => Object.fromEntries(keys.map((k) => [k, { answered: 5 }]));

describe('lange Pause erkennen', () => {
  it('meldet nichts ohne Verlauf und bei kurzen Lücken', () => {
    expect(findLearningPause({}, null, '2026-12-30')).toBeNull();
    expect(findLearningPause(days('2026-12-17'), '2026-12-17', '2026-12-30')).toBeNull();
  });

  it('meldet eine Pause ab 14 Tagen, auch wenn nur der letzte Lerntag bekannt ist', () => {
    const pause = { lastDay: '2026-12-16', returnDay: '2026-12-30', days: 14 };
    expect(findLearningPause(days('2026-12-15', '2026-12-16'), '2026-12-16', '2026-12-30')).toEqual(pause);
    expect(findLearningPause({}, '2026-12-16', '2026-12-30')).toEqual(pause);
  });

  it('merkt sich die Pause nach der Rückkehr, aber nicht für immer', () => {
    const history = days('2026-10-01', '2026-11-20', '2026-11-21');
    const pause = { lastDay: '2026-10-01', returnDay: '2026-11-20', days: 50 };
    expect(findLearningPause(history, '2026-11-21', '2026-11-22')).toEqual(pause);
    const stillLearning = { ...history, ...days('2026-12-01', '2026-12-10', '2026-12-20', '2026-12-30') };
    expect(findLearningPause(stillLearning, '2026-12-30', '2026-12-30')).toBeNull();
  });

  it('zählt Tage ohne Antwort nicht als Lerntag', () => {
    const history = { ...days('2026-11-01'), '2026-12-25': { answered: 0 } };
    expect(findLearningPause(history, null, '2026-12-30')?.days).toBe(59);
  });
});
