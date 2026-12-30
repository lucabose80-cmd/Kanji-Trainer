import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { VocabProgress } from '../../types/kanji';
import { countQuizAnswer, countUnassisted, getVocabDueAt, isVocabDue, knownFromList, mergeVocabEntry } from '../sharedVocabCount';

const DAY = 24 * 60 * 60 * 1000;
const read3 = () => countUnassisted(countUnassisted(countUnassisted(undefined)));
const gap = (p: VocabProgress) => Math.round((Date.parse(getVocabDueAt(p)!) - Date.now()) / DAY);
const goToDue = (p: VocabProgress) => vi.setSystemTime(Date.parse(getVocabDueAt(p)!));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2027, 0, 4, 12));
});
afterEach(() => vi.useRealTimers());

it('fragt ein gekonntes Wort in wachsenden Abständen wieder ab', () => {
  let p = read3();
  expect(isVocabDue(p)).toBe(false);
  const gaps = [gap(p)];
  for (let i = 0; i < 6; i += 1) {
    goToDue(p);
    expect(isVocabDue(p)).toBe(true);
    p = countQuizAnswer(p, true);
    expect(isVocabDue(p)).toBe(false);
    gaps.push(gap(p));
  }
  expect(gaps).toEqual([7, 7, 14, 30, 60, 120, 120]);
});

it('lernt ein Wort neu, dessen Bedeutung vergessen ist', () => {
  const p = countQuizAnswer(countQuizAnswer(read3(), true), false);
  expect(p).toMatchObject({ known: false, exposures: 0, review: null });
  expect(isVocabDue(p)).toBe(false);
});

it('behält ein Wort als gekonnt, das nur nicht geschrieben werden konnte, und fragt morgen wieder', () => {
  let p = read3();
  goToDue(p);
  p = countQuizAnswer(countQuizAnswer(p, true), false, true);
  expect(p.known).toBe(true);
  expect(gap(p)).toBe(1);
});

it('verschiebt den Termin weder durch Lesen noch durch Üben vor der Fälligkeit', () => {
  let p = read3();
  goToDue(p);
  p = countQuizAnswer(p, true);
  const due = getVocabDueAt(p);
  vi.setSystemTime(Date.now() + 2 * DAY);
  expect(getVocabDueAt(countUnassisted(p))).toBe(due);
  expect(getVocabDueAt(countQuizAnswer(p, true))).toBe(due);
});

it('gleicht Wiederholungen beider Apps ab, die spätere gilt', () => {
  const start = read3();
  goToDue(start);
  const first = countQuizAnswer(start, true);
  goToDue(first);
  const second = countQuizAnswer(first, true);
  expect(mergeVocabEntry(first, second).review).toEqual(second.review);
  expect(mergeVocabEntry(second, first).review).toEqual(second.review);
  expect(mergeVocabEntry(second, start).review).toEqual(second.review);
  expect(mergeVocabEntry(second, second)).toBe(second);
});

it('fragt Wörter aus der geteilten Liste nicht ab, die hier nie gelesen wurden', () => {
  expect(isVocabDue(knownFromList())).toBe(false);
});
