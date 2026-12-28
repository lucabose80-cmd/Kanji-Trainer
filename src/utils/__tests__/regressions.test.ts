import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KANJI_LIST } from '../../data';
import { KANJI_READING_BANK } from '../../data/readingBank';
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
import { generateKanjiReading } from '../readingGenerator';
import { createDefaultState, getTodayKey, getYesterdayKey, normalizeRollover } from '../storage';
import { OTHER_VALID_READINGS } from '../../data/otherReadings';
import { buildVocabQuiz, getGlossParts, VocabRow } from '../../components/VocabView';
import { extractVocabKeysFromKanjiText, KANJI_VOCAB_LIST, mergeRemoteKnownVocab } from '../vocabSync';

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

  it('generiert stimmige Lesetexte aus mehreren Szenarien', () => {
    for (const level of ['N5', 'N4'] as const) {
      const all = Array.from({ length: 400 }, (_, i) => generateKanjiReading(level, 1_790_000_000_000 + i * 37));
      expect(new Set(all.map((p) => p.genreDe)).size).toBe(3);
      expect(new Set(all.map((p) => p.textJp)).size).toBeGreaterThan(70);
      for (const p of all) {
        const plain = p.textJp.replace(/\[[^\]]*\]/g, '');
        expect(plain).not.toMatch(/来[週月]に/);
        expect(p.glossary.length).toBeGreaterThan(0);
        for (const q of p.questions) {
          expect(q.choices).toContain(q.answer);
          expect(plain).toContain(q.explanationDe.match(/„(.+)“/)![1]);
        }
      }
      expect(generateKanjiReading(level, 5, generateKanjiReading(level, 5).textJp).textJp).not.toBe(
        generateKanjiReading(level, 5).textJp,
      );
    }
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

  it('wertet nur ganze Wörter als gelesen', () => {
    const keys = extractVocabKeysFromKanjiText('春休[はるやす]みに電車[でんしゃ]で行[い]く。');
    expect(keys).toContain('電車');
    expect(keys).not.toContain('車');
    expect(keys).not.toContain('春');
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
});
