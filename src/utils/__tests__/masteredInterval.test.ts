import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { UserState } from '../../types/kanji';
import { getKanjiProgress, getWordStage, recordKanjiResult } from '../kanjiSession';
import { createDefaultState } from '../storage';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const DAY = 24 * 60 * 60 * 1000;
const gapDays = (s: UserState) => (Date.parse(s.progress['水'].nextDueAt!) - Date.now()) / DAY;
const answer = (s: UserState, ok: boolean) => recordKanjiResult(s, '水', ok);
const goToDue = (s: UserState) => vi.setSystemTime(Date.parse(s.progress['水'].nextDueAt!));

/** Bis Stufe 5 immer bei Fälligkeit richtig beantwortet, frühestens am nächsten Tag. */
function reachTop(): UserState {
  vi.setSystemTime(new Date(2027, 0, 4, 12));
  let s = createDefaultState();
  for (let i = 0; i < 5; i += 1) {
    if (i > 0) vi.setSystemTime(Math.max(Date.now() + DAY, Date.parse(s.progress['水'].nextDueAt!)));
    s = answer(s, true);
  }
  expect(s.progress['水'].srsStage).toBe(5);
  return s;
}

it('fragt Gekonntes auf Stufe 5 weiter ab, in wachsenden Abständen', () => {
  let s = reachTop();
  const gaps = [gapDays(s)];
  for (let i = 0; i < 4; i += 1) {
    goToDue(s);
    s = answer(s, true);
    gaps.push(gapDays(s));
  }
  expect(gaps).toEqual([14, 30, 60, 120, 120]);
});

it('beginnt nach einem Fehler wieder beim ersten Abstand', () => {
  let s = reachTop();
  goToDue(s);
  s = answer(s, true);
  goToDue(s);
  s = answer(s, false);
  expect(s.progress['水'].srsStage).toBe(4);
  expect(gapDays(s)).toBeLessThan(1);
  vi.setSystemTime(Date.now() + DAY);
  s = answer(s, true);
  expect(gapDays(s)).toBe(14);
});

it('lässt den Abstand durch Üben vor der Fälligkeit weder wachsen noch schrumpfen', () => {
  let s = reachTop();
  goToDue(s);
  s = answer(s, true);
  const gap = gapDays(s);
  vi.setSystemTime(Date.now() + 5 * DAY);
  s = answer(answer(s, true), true);
  expect(gapDays(s)).toBe(gap);
});

it('gibt einem Wort die Stufe seines unsichersten Kanji', () => {
  const at = (srsStage: number) => ({ ...getKanjiProgress({}, ''), srsStage });
  expect(getWordStage('水曜日', { 水: at(5), 曜: at(2), 日: at(4) })).toBe(2);
  expect(getWordStage('食べる', { 食: at(3) })).toBe(3);
  expect(getWordStage('これ', {})).toBeNull();
});
