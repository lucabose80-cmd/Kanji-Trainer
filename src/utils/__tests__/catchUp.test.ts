import { describe, expect, it, vi } from 'vitest';
import { KANJI_LIST } from '../../data';
import { KanjiProgress, UserState, VocabProgress } from '../../types/kanji';

vi.mock('../../firebase', () => ({ db: {}, auth: {} }));

const { buildCatchUpRound, getCatchUpPending, recordCatchUpKanji } = await import('../catchUp');
const { isKanjiLearned } = await import('../kanjiSession');
const { findLearningPause } = await import('../learningPause');
const { createDefaultState, getTodayKey } = await import('../storage');
const { isVocabKnown, KANJI_VOCAB_LIST, recordVocabLookup, recordVocabUnassistedExposure } = await import('../vocabSync');

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const learned = (srsStage: number, n = 60, manualLearned = false): KanjiProgress => ({
  srsStage, manualLearned, correctCount: 4, wrongCount: 0, lastPracticedAt: daysAgo(n), nextDueAt: daysAgo(n - 7),
});
const known = (n = 60): VocabProgress => ({ exposures: 3, lookups: 0, known: true, lastSeenAt: daysAgo(n) });

function pausedState(kanji: number, words: number): UserState {
  const lastDay = getTodayKey(new Date(daysAgo(60)));
  return {
    ...createDefaultState(),
    lastActiveDate: lastDay,
    history: { [lastDay]: { answered: 9, correct: 9 } },
    progress: Object.fromEntries(KANJI_LIST.slice(0, kanji).map((k) => [k.char, learned(3 + (kanji % 3))])),
    vocabKnowledge: Object.fromEntries(KANJI_VOCAB_LIST.slice(0, words).map((v) => [v.jp, known()])),
  };
}
const pauseOf = (s: UserState) => findLearningPause(s.history, s.lastActiveDate, getTodayKey());

describe('Aufholen im Kanji-Trainer', () => {
  it('fragt nur Gekonntes ab, das älteste zuerst', () => {
    const state = pausedState(3, 0);
    const [a, b, c, d] = KANJI_LIST.map((k) => k.char);
    state.progress = { [a]: learned(3, 61), [b]: learned(5, 90), [c]: learned(2, 99), [d]: { ...learned(3), lastPracticedAt: null, nextDueAt: null, manualLearned: true } };
    const chars = getCatchUpPending(state, pauseOf(state)).kanji.map((k) => k.char);
    expect(new Set(chars)).toEqual(new Set([a, b, d]));
    expect(chars.indexOf(b)).toBeLessThan(chars.indexOf(a));
  });

  it('mischt Kanji und Wörter und füllt auf, wenn eins davon fehlt', () => {
    const sizes = (kanji: number, words: number) => {
      const s = pausedState(kanji, words);
      const { cards, extras } = buildCatchUpRound(s, pauseOf(s));
      return [cards.length, extras.flatMap((e) => e.questions).length];
    };
    expect(sizes(30, 30)).toEqual([8, 4]);
    expect(sizes(30, 0)).toEqual([12, 0]);
    expect(sizes(2, 30)).toEqual([2, 10]);
    expect(sizes(0, 2)).toEqual([0, 2]);
  });

  it('fragt genau die offenen Wörter und lässt Nichtwissen zu', () => {
    const s = pausedState(0, 30);
    const questions = buildCatchUpRound(s, pauseOf(s)).extras.flatMap((e) => e.questions);
    for (const q of questions) {
      expect(s.vocabKnowledge[q.word.jp]).toBeDefined();
      expect(q.choices).toContain(q.answer);
      expect(q.choices[q.choices.length - 1]).toBe('Weiß ich nicht mehr');
    }
  });

  it('nimmt Vergessenes aus dem Gelernten, behält Gekonntes und wird fertig', () => {
    let s = pausedState(20, 10);
    s.progress[KANJI_LIST[0].char] = learned(5, 60, true);
    const kept: string[] = [];
    let rounds = 0;
    for (; rounds < 20; rounds += 1) {
      const pause = pauseOf(s);
      const { cards, extras } = buildCatchUpRound(s, pause);
      if (cards.length + extras.length === 0) break;
      cards.forEach((card) => {
        const ok = card.char !== KANJI_LIST[0].char && card.char !== KANJI_LIST[1].char;
        s = recordCatchUpKanji(s, card.char, ok);
        if (ok) kept.push(card.char);
      });
      extras.flatMap((e) => e.questions).forEach((q, i) => {
        const record = i % 2 ? recordVocabLookup(s.vocabKnowledge, q.word.jp) : recordVocabUnassistedExposure(s.vocabKnowledge, [q.word.jp]);
        s = { ...s, vocabKnowledge: record };
        expect(isVocabKnown(s.vocabKnowledge, q.word.jp)).toBe(i % 2 === 0);
      });
    }
    expect(rounds).toBe(3);
    expect(new Set(kept).size).toBe(18);
    expect(kept.every((c) => isKanjiLearned(s.progress[c]))).toBe(true);
    expect(isKanjiLearned(s.progress[KANJI_LIST[0].char])).toBe(false);
    expect(isKanjiLearned(s.progress[KANJI_LIST[1].char])).toBe(false);
  });
});
