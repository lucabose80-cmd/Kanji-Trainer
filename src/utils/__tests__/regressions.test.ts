import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KANJI_LIST } from '../../data';
import { KanjiProgress } from '../../types/kanji';
import { mergeStreak } from '../cloudSync';
import {
  buildKanjiSession,
  getQuizMeaning,
  isKanjiDue,
  recordDailyActivity,
  recordKanjiResult,
} from '../kanjiSession';
import { evaluateWordReading } from '../readingEvaluator';
import { createDefaultState, getTodayKey, getYesterdayKey, normalizeRollover } from '../storage';
import { OTHER_VALID_READINGS } from '../../data/otherReadings';
import { buildVocabQuiz, getGlossParts, VocabRow } from '../../components/VocabView';
import { KANJI_VOCAB_LIST, mergeRemoteKnownVocab } from '../vocabSync';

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

  it('hat stimmige Wörter', () => {
    for (const k of KANJI_LIST) {
      for (const w of k.words) {
        expect(w.jp).toContain(k.char);
        const okuriganaReadings = k.kunyomi.filter((r) => r.includes('(')).map((r) => r.replace(/[()]/g, ''));
        if (w.jp === k.char) expect(okuriganaReadings).not.toContain(w.reading);
      }
    }
  });

  it('akzeptiert gleichwertige Lesungen', () => {
    expect(evaluateWordReading({ jp: '明日', reading: 'あした', de: 'morgen' }, 'asu').ok).toBe(true);
    expect(evaluateWordReading({ jp: '明日', reading: 'あした', de: 'morgen' }, 'kyou').ok).toBe(false);
  });

  it('bietet keine gültige Lesung als falsche Antwort an', () => {
    const norm = (r: string) =>
      r.replace(/[()]/g, '').replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
    for (const char of Object.keys(OTHER_VALID_READINGS)) {
      const card = buildKanjiSession({ mode: 'single', levelFilter: 'all', singleChar: char }, {})[1];
      expect(card.choices!.length).toBeGreaterThanOrEqual(6);
      for (const c of card.choices!) expect(OTHER_VALID_READINGS[char]).not.toContain(norm(c));
    }
  });

  it('baut Vokabelfragen mit genau einer passenden Bedeutung', () => {
    const rows: VocabRow[] = KANJI_VOCAB_LIST.map((v) => ({
      key: v.jp, reading: v.reading, de: v.de, level: v.level, status: 'new',
      progress: { exposures: 0, lookups: 0, known: false, lastSeenAt: null },
    }));
    for (let seed = 1; seed <= 100; seed += 1) {
      for (const q of buildVocabQuiz(rows, seed % 2 ? 'N5' : 'N4', seed)) {
        expect(q.choices).toHaveLength(4);
        const own = getGlossParts(q.de);
        expect(q.choices.filter((c) => getGlossParts(c).some((p) => own.includes(p)))).toHaveLength(1);
      }
    }
  });
});

describe('Tages-Session: Fälliges zuerst', () => {
  // Mittags, damit der Test unabhängig von Uhrzeit und Reset-Stunde ist.
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 28, 12));
  });
  afterEach(() => vi.useRealTimers());

  const entry = (practiced: Date, due: Date, extra = {}) => ({
    srsStage: 2,
    manualLearned: false,
    correctCount: 2,
    wrongCount: 0,
    lastPracticedAt: practiced.toISOString(),
    nextDueAt: due.toISOString(),
    ...extra,
  });

  it('zieht vor, was erst im Lauf des Tages fällig wird', () => {
    const p = entry(new Date(2026, 11, 27, 20), new Date(2026, 11, 28, 20));
    expect(isKanjiDue(p)).toBe(true);
    // Nach Mitternacht, aber vor der Reset-Zeit (3 Uhr), zählt noch zum selben Lerntag.
    expect(isKanjiDue({ ...p, nextDueAt: new Date(2026, 11, 29, 2).toISOString() })).toBe(true);
    expect(isKanjiDue({ ...p, nextDueAt: new Date(2026, 11, 29, 4).toISOString() })).toBe(false);
    const cards = buildKanjiSession({ mode: 'daily', levelFilter: 'all', count: 5 }, { 水: p });
    expect(cards[0].char).toBe('水');
  });

  it('wiederholt heute schon Geübtes nicht vor der Zeit', () => {
    expect(isKanjiDue(entry(new Date(2026, 11, 28, 10), new Date(2026, 11, 28, 22)))).toBe(false);
  });

  it('fragt am längsten Fälliges zuerst ab, egal wie gut es sitzt', () => {
    const chars = KANJI_LIST.filter((k) => k.level === 'N5').slice(0, 6).map((k) => k.char);
    const progress = Object.fromEntries(
      chars.map((c, i) => [c, entry(new Date(2026, 11, 1), new Date(2026, 11, 20 + i), { srsStage: 5 - i })]),
    );
    const cards = buildKanjiSession({ mode: 'daily', levelFilter: 'N5', count: 4 }, progress);
    expect(cards.map((c) => c.char)).toEqual(chars.slice(0, 4));
  });

  it('macht nach einem Abbruch mit den übrigen Kanji weiter', () => {
    const shaky = KANJI_LIST.filter((k) => k.level === 'N5').slice(0, 10).map((k) => k.char);
    let state = createDefaultState();
    state.progress = Object.fromEntries(
      shaky.map((c) => [c, entry(new Date(2026, 11, 26), new Date(2026, 11, 30), { srsStage: 0, wrongCount: 1 })]),
    );
    const config = { mode: 'daily', levelFilter: 'N5', count: 10 } as const;
    const done = buildKanjiSession(config, state.progress).slice(0, 5).map((c) => c.char);
    done.forEach((c, i) => {
      state = recordKanjiResult(state, c, i % 2 === 0);
    });
    expect(state.todayStats.answered).toBe(5);
    const next = buildKanjiSession(config, state.progress).map((c) => c.char);
    expect(next.slice(0, 5).sort()).toEqual(shaky.filter((c) => !done.includes(c)).sort());
    expect(next.some((c) => done.includes(c))).toBe(false);
  });
});
