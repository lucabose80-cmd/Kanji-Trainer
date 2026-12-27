import { describe, expect, it } from 'vitest';
import { KANJI_LIST } from '../../data';
import { KANJI_READING_BANK } from '../../data/readingBank';
import { KanjiProgress } from '../../types/kanji';
import { mergeStreak } from '../cloudSync';
import {
  buildKanjiSession,
  getQuizMeaning,
  recordDailyActivity,
  recordKanjiResult,
} from '../kanjiSession';
import { evaluateWordReading } from '../readingEvaluator';
import { generateKanjiReading } from '../readingGenerator';
import { createDefaultState, getTodayKey, getYesterdayKey, normalizeRollover } from '../storage';
import { mergeRemoteKnownVocab } from '../vocabSync';

const wrongOnce: KanjiProgress = {
  srsStage: 0,
  manualLearned: false,
  correctCount: 0,
  wrongCount: 1,
  lastPracticedAt: null,
  nextDueAt: null,
};

describe('Regressionen', () => {
  it('bietet nie zwei richtige oder gleiche Antworten an', () => {
    const byChar = new Map(KANJI_LIST.map((k) => [k.char, k]));
    const cards = buildKanjiSession({ mode: 'daily', levelFilter: 'all', count: KANJI_LIST.length }, {});
    for (const card of cards) {
      const target = byChar.get(card.char)!;
      const choices = card.choices!;
      expect(new Set(choices).size).toBe(4);
      expect(choices).toContain(card.type === 'meaning' ? getQuizMeaning(target.meaningDe[0]) : target.char);
      const own = target.meaningDe.map(getQuizMeaning);
      const alsoRight = choices.filter((c) =>
        card.type === 'meaning'
          ? own.includes(c)
          : byChar.get(c)!.meaningDe.some((m) => own.includes(getQuizMeaning(m))),
      );
      expect(alsoRight).toHaveLength(1);
    }
  });

  it('mischt den Level-Test und fragt keine Selbsteinschätzung ab', () => {
    const cards = buildKanjiSession({ mode: 'daily', levelFilter: 'N5', count: 15, checkLevel: 'N5' }, {});
    expect(cards).toHaveLength(15);
    expect(new Set(cards.map((c) => c.type)).size).toBe(4);
    expect(cards.some((c) => c.type === 'draw')).toBe(false);
    const firstInOrder = KANJI_LIST.slice(0, 15).map((k) => k.char);
    expect(cards.map((c) => c.char)).not.toEqual(firstInOrder);
  });

  it('übt unter „Schwächen“ nur fällige oder schwierige Kanji', () => {
    expect(buildKanjiSession({ mode: 'weak', levelFilter: 'all' }, {})).toEqual([]);
    const cards = buildKanjiSession({ mode: 'weak', levelFilter: 'all' }, { 水: wrongOnce });
    expect(cards.map((c) => c.char)).toEqual(['水']);
  });

  it('zählt die Streak auch, wenn der Tag mit Lesen oder Vokabeln beginnt', () => {
    const state = { ...createDefaultState(), streakDays: 4, lastActiveDate: getYesterdayKey() };
    const afterReading = recordDailyActivity(state, true);
    expect(afterReading.streakDays).toBe(5);
    expect(recordKanjiResult(afterReading, '水', true)).toMatchObject({
      streakDays: 5,
      todayStats: { date: getTodayKey(), answered: 2, correct: 2 },
    });
  });

  it('übernimmt beim Sync den jüngeren Streak-Stand', () => {
    const old = { streakDays: 12, lastActiveDate: '2026-01-01' };
    expect(mergeStreak(old, { streakDays: 1, lastActiveDate: '2026-01-10' }).streakDays).toBe(1);
    expect(mergeStreak({ streakDays: 1, lastActiveDate: '2026-01-02' }, old).streakDays).toBe(13);
    expect(mergeStreak(old, { ...old, streakDays: 3 }).streakDays).toBe(12);
  });

  it('erzeugt ohne inhaltliche Änderung keinen neuen Zustand (keine Sync-Schleife)', () => {
    const payload = { known: ['水'], learning: ['山'], updatedAt: '2026-01-01T00:00:00Z' };
    const merged = mergeRemoteKnownVocab({}, payload);
    expect(merged.水.known).toBe(true);
    expect(mergeRemoteKnownVocab(merged, { ...payload, updatedAt: '2026-01-02T00:00:00Z' })).toBe(merged);
    const state = createDefaultState();
    expect(normalizeRollover(state)).toBe(state);
  });

  it('generiert abwechslungsreiche Lesetexte ohne Furigana-Klammern in der Erklärung', () => {
    for (const level of ['N5', 'N4'] as const) {
      const passages = Array.from({ length: 300 }, (_, i) => generateKanjiReading(level, 1_790_000_000_000 + i * 37));
      expect(new Set(passages.map((p) => p.textJp)).size).toBeGreaterThan(20);
      expect(passages.flatMap((p) => p.questions).some((q) => q.explanationDe.includes('['))).toBe(false);
    }
  });

  it('hat stimmige Wörter und Lesetexte', () => {
    for (const k of KANJI_LIST) {
      for (const w of k.words) {
        expect(w.jp).toContain(k.char);
        const okuriganaReadings = k.kunyomi.filter((r) => r.includes('(')).map((r) => r.replace(/[()]/g, ''));
        if (w.jp === k.char) expect(okuriganaReadings).not.toContain(w.reading);
      }
    }
    for (const p of KANJI_READING_BANK) {
      const text = (p.title + p.textJp).replace(/\[[^\]]*\]/g, '');
      for (const ch of p.focusKanji) expect(text).toContain(ch);
      for (const q of p.questions) expect(q.choices).toContain(q.answer);
    }
  });

  it('akzeptiert gleichwertige Lesungen', () => {
    expect(evaluateWordReading({ jp: '明日', reading: 'あした', de: 'morgen' }, 'asu').ok).toBe(true);
    expect(evaluateWordReading({ jp: '明日', reading: 'あした', de: 'morgen' }, 'kyou').ok).toBe(false);
  });
});
