import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserState } from '../../types/kanji';
import { buildKanjiSession, countNewToday, recordKanjiResult } from '../kanjiSession';
import { createDefaultState } from '../storage';

const HOUR = 60 * 60 * 1000;
const stage = (s: UserState) => s.progress['水'].srsStage;
const answer = (s: UserState, ...results: boolean[]) => results.reduce((acc, ok) => recordKanjiResult(acc, '水', ok), s);
const wait = (hours: number) => vi.setSystemTime(Date.now() + hours * HOUR);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2027, 0, 4, 12));
});
afterEach(() => vi.useRealTimers());

describe('höchstens eine Stufe pro Tag', () => {
  it('steigt durch mehrfaches Üben am selben Tag nur einmal', () => {
    let s = answer(createDefaultState(), true, true, true, true, true);
    expect(stage(s)).toBe(1);
    wait(24);
    s = answer(s, true, true);
    expect(stage(s)).toBe(2);
  });

  it('verschiebt den Termin durch zusätzliches Üben nicht', () => {
    const s = answer(createDefaultState(), true);
    const due = s.progress['水'].nextDueAt;
    wait(1);
    expect(answer(s, true).progress['水'].nextDueAt).toBe(due);
  });

  it('fällt nach einem Fehler nur um eine Stufe', () => {
    let s = createDefaultState();
    for (let i = 0; i < 3; i += 1) {
      s = answer(s, true);
      wait(24);
    }
    expect(stage(s)).toBe(3);
    expect(stage(answer(s, false, false, false))).toBe(2);
  });
});

describe('neue Kanji pro Tag', () => {
  const daily = (s: UserState, newPerDay: number) =>
    buildKanjiSession({ mode: 'daily', levelFilter: 'all', count: 8, newPerDay }, s.progress);
  const practice = (s: UserState, newPerDay: number) =>
    daily(s, newPerDay).reduce((acc, card) => recordKanjiResult(acc, card.char, true), s);

  it('kommen nur bis zur Grenze dazu und am nächsten Tag wieder', () => {
    let s = createDefaultState();
    for (let i = 0; i < 4; i += 1) s = practice(s, 10);
    expect(countNewToday(s.progress)).toBe(10);
    // Statt neuer Kanji kommen bekannte, die Session bleibt nie leer.
    expect(daily(s, 10)).toHaveLength(8);
    wait(24);
    expect(countNewToday(s.progress)).toBe(0);
    for (let i = 0; i < 4; i += 1) s = practice(s, 10);
    expect(Object.keys(s.progress)).toHaveLength(20);
  });

  it('kommen ohne Grenze unbegrenzt', () => {
    let s = createDefaultState();
    for (let i = 0; i < 4; i += 1) s = practice(s, 0);
    expect(countNewToday(s.progress)).toBe(32);
  });
});
