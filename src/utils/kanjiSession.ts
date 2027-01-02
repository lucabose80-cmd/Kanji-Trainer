import { KANJI_LIST } from '../data';
import { OTHER_VALID_READINGS } from '../data/otherReadings';
import {
  JlptLevel,
  KanjiLevel,
  KanjiCategoryId,
  KanjiEntry,
  KanjiProgress,
  KanjiQuizType,
  KanjiSessionCard,
  UserState,
} from '../types/kanji';
import { getDayStart, getNextStage } from './dailyStage';
import { getMasteredInterval } from './masteredInterval';
import { getAllKanjiReadings, normalizeReading } from './readingEvaluator';
import { findSoundChanges, getPossibleSoundForms, getPracticeWords } from './soundChange';
import { getTodayKey, getYesterdayKey } from './storage';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const INTERVAL_HOURS = [4, 12, 24, 72, 168];
/** Auf Stufe 5 wächst der Abstand mit jeder richtigen Wiederholung; ein Fehler beginnt wieder vorn. */
const MASTERED_INTERVAL_DAYS = [14, 30, 60, 120];

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getKanjiProgress(
  map: Record<string, KanjiProgress>,
  char: string,
): KanjiProgress {
  return (
    map[char] ?? {
      srsStage: 0,
      manualLearned: false,
      correctCount: 0,
      wrongCount: 0,
      lastPracticedAt: null,
      nextDueAt: null,
    }
  );
}

/**
 * Shared learning threshold for Bunpou-Trainer sync:
 * A Kanji counts as learned if manually checked OR SRS stage >= 3.
 */
export function isKanjiLearned(p?: KanjiProgress): boolean {
  if (!p) return false;
  return p.manualLearned || p.srsStage >= 3;
}

/** Schon vorgestellt und mindestens einmal beantwortet; alles andere darf in keiner Aufgabe stecken. */
export function isKanjiStarted(p?: KanjiProgress): boolean {
  return isKanjiLearned(p) || (!!p && p.correctCount + p.wrongCount > 0);
}

/** Abgefragt werden nur Wörter, deren Kanji alle schon dran waren. Wörter ohne Kanji gehen immer. */
export function hasOnlyStartedKanji(jp: string, map: Record<string, KanjiProgress>): boolean {
  return Array.from(jp).every((c) => !/\p{Script=Han}/u.test(c) || c === '々' || isKanjiStarted(map[c]));
}

export function getLearnedKanjiArray(map: Record<string, KanjiProgress>): string[] {
  return Object.entries(map)
    .filter(([, prog]) => isKanjiLearned(prog))
    .map(([char]) => char)
    .sort();
}

/** Ein Wort ist so weit wie sein unsicherstes Kanji; ohne Kanji gibt es keine Stufe. */
export function getWordStage(jp: string, map: Record<string, KanjiProgress>): number | null {
  const chars = Array.from(jp).filter((c) => /\p{Script=Han}/u.test(c) && c !== '々');
  return chars.length > 0 ? Math.min(...chars.map((c) => getKanjiProgress(map, c).srsStage)) : null;
}

/**
 * Fällig ist, was jetzt oder noch am laufenden Lerntag (bis zur Reset-Zeit) dran ist.
 * Heute schon Geübtes kommt erst zur genauen Uhrzeit wieder, sonst käme nie etwas Neues.
 */
export function isKanjiDue(p: KanjiProgress, now = Date.now()): boolean {
  if (!p.nextDueAt) return false;
  const dueAt = new Date(p.nextDueAt);
  if (dueAt.getTime() <= now) return true;
  if (!p.lastPracticedAt) return false;
  const today = getTodayKey(new Date(now));
  return getTodayKey(dueAt) <= today && getTodayKey(new Date(p.lastPracticedAt)) < today;
}

export function isKanjiWeak(p: KanjiProgress): boolean {
  return p.wrongCount > 0 && p.srsStage <= 2;
}

function toTime(iso: string | null): number {
  return iso ? new Date(iso).getTime() : 0;
}

/** Fälliges zuerst, das am längsten Fällige ganz vorn; danach, was am längsten nicht geübt wurde. */
export function compareReviewAge(a: KanjiProgress, b: KanjiProgress, now = Date.now()): number {
  const aDue = isKanjiDue(a, now);
  if (aDue !== isKanjiDue(b, now)) return aDue ? -1 : 1;
  return (
    (aDue ? toTime(a.nextDueAt) - toTime(b.nextDueAt) : 0) ||
    toTime(a.lastPracticedAt) - toTime(b.lastPracticedAt) ||
    a.srsStage - b.srsStage
  );
}

export function getDueKanjiCount(
  allKanji: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
  levelFilter: 'all' | KanjiLevel,
  now = Date.now(),
): number {
  return allKanji.filter((k) => {
    if (levelFilter !== 'all' && k.level !== levelFilter) return false;
    const p = progressMap[k.char];
    return Boolean(p && isKanjiDue(p, now));
  }).length;
}

/** Bedeutung ohne Hinweise wie „(in 胡椒)“, die in einer Abfrage die Lösung verraten. */
export function getQuizMeaning(meaning: string): string {
  return meaning.replace(/\s*\(in [^)]*\)/g, '');
}

function shareMeaning(a: KanjiEntry, b: KanjiEntry): boolean {
  const own = new Set(a.meaningDe.map((m) => getQuizMeaning(m).toLowerCase()));
  return b.meaningDe.some((m) => own.has(getQuizMeaning(m).toLowerCase()));
}

/** Kanji, die heute zum ersten Mal geübt wurden. */
export function countNewToday(progressMap: Record<string, KanjiProgress>, now = Date.now()): number {
  const today = getTodayKey(new Date(now));
  return Object.values(progressMap).filter((p) => p.dayStart?.isNew && p.dayStart.day === today).length;
}

export function getWeakKanjiCount(
  allKanji: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
  levelFilter: 'all' | KanjiLevel,
  now = Date.now(),
): number {
  return allKanji.filter((k) => {
    if (levelFilter !== 'all' && k.level !== levelFilter) return false;
    const p = progressMap[k.char];
    return Boolean(p && (isKanjiDue(p, now) || isKanjiWeak(p)));
  }).length;
}

export function buildChoices(target: KanjiEntry, pool: KanjiEntry[], kind: 'meaning' | 'context'): string[] {
  // Kanji mit gleicher Bedeutung (z. B. 晩/夕) wären ebenfalls richtig oder doppelt.
  const others: KanjiEntry[] = [];
  for (const k of shuffle(pool)) {
    if (others.length >= 3) break;
    if (k.char === target.char || [target, ...others].some((o) => shareMeaning(o, k))) continue;
    others.push(k);
  }
  const items = [target, ...others].map((k) =>
    kind === 'meaning' ? getQuizMeaning(k.meaningDe[0]) : k.char,
  );
  return shuffle(items);
}

function buildAllReadingChoices(
  target: KanjiEntry,
  pool: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>,
): string[] {
  const correct = getAllKanjiReadings(target);
  const takenNorm = new Set([
    ...correct.map(normalizeReading),
    ...(OTHER_VALID_READINGS[target.char] ?? []),
    ...getPossibleSoundForms(target.char),
  ]);
  const targetSize = Math.max(6, Math.min(8, correct.length + 4));
  const distractors: string[] = [];

  // Falsche Antworten kommen möglichst von Kanji, die schon dran waren, damit nichts Fremdes auftaucht.
  const others = shuffle(pool.filter((k) => k.char !== target.char)).sort(
    (a, b) => Number(isKanjiStarted(progressMap[b.char])) - Number(isKanjiStarted(progressMap[a.char])),
  );
  let pickKun = true;
  for (const k of others) {
    if (correct.length + distractors.length >= targetSize) break;
    const candidates = pickKun
      ? [...k.kunyomi, ...k.onyomi]
      : [...k.onyomi, ...k.kunyomi];
    pickKun = !pickKun;
    for (const r of candidates) {
      if (correct.length + distractors.length >= targetSize) break;
      const norm = normalizeReading(r);
      if (!norm || takenNorm.has(norm)) continue;
      takenNorm.add(norm);
      distractors.push(r);
      break;
    }
  }

  return shuffle([...correct, ...distractors]);
}

/**
 * Jedes zweite Mal ein Wort, in dem sich die Lesung dieses Kanji verändert (三百), sonst eines der Karte.
 * Wörter mit einem Kanji, das noch nicht dran war, fallen weg; ohne passendes Wort kommt null zurück.
 */
function pickWordIndex(
  k: KanjiEntry,
  turn: number,
  preferChanged: boolean,
  progressMap: Record<string, KanjiProgress>,
): number | null {
  const words = getPracticeWords(k);
  const fair = words.flatMap((w, i) =>
    Array.from(w.jp).every(
      (c) => c === k.char || c === '々' || !/\p{Script=Han}/u.test(c) || isKanjiStarted(progressMap[c]),
    )
      ? [i]
      : [],
  );
  if (fair.length === 0) return null;
  const changed = fair.filter((i) =>
    findSoundChanges(words[i].jp, words[i].reading)?.some((c) => c.char === k.char),
  );
  if (changed.length > 0 && (preferChanged || Math.random() < 0.5)) {
    return changed[Math.floor(Math.random() * changed.length)];
  }
  const onCard = fair.filter((i) => i < k.words.length);
  const pool = onCard.length > 0 ? onCard : fair;
  return pool[turn % pool.length];
}

export function buildKanjiSession(
  config: {
    mode: 'daily' | 'draw' | 'weak' | 'category' | 'single';
    levelFilter: 'all' | KanjiLevel;
    categoryId?: KanjiCategoryId;
    singleChar?: string;
    count?: number;
    /** Neue Kanji pro Tag; fehlt sie oder ist sie 0, gibt es keine Grenze. */
    newPerDay?: number;
    checkLevel?: JlptLevel;
  },
  progressMap: Record<string, KanjiProgress>,
  allKanji = KANJI_LIST,
): KanjiSessionCard[] {
  const count = config.count ?? 8;
  const now = Date.now();

  const pool = allKanji.filter((k) => {
    if (config.singleChar) return k.char === config.singleChar;
    if (config.categoryId && k.category !== config.categoryId) return false;
    if (config.levelFilter !== 'all' && k.level !== config.levelFilter) return false;
    return true;
  });

  if (pool.length === 0) return [];

  if (config.mode === 'single' && config.singleChar) {
    const k = pool[0];
    const wordIndex = pickWordIndex(k, 0, true, progressMap);
    return [
      { id: `${k.char}-m`, char: k.char, type: 'meaning', choices: buildChoices(k, allKanji, 'meaning') },
      { id: `${k.char}-ar`, char: k.char, type: 'all_readings', choices: buildAllReadingChoices(k, allKanji, progressMap) },
      { id: `${k.char}-r`, char: k.char, type: 'reading' },
      ...(wordIndex === null
        ? []
        : [{ id: `${k.char}-wr`, char: k.char, type: 'word_reading' as const, wordIndex }]),
      { id: `${k.char}-d`, char: k.char, type: 'draw' },
    ];
  }

  const byAge = (a: KanjiEntry, b: KanjiEntry) =>
    compareReviewAge(getKanjiProgress(progressMap, a.char), getKanjiProgress(progressMap, b.char), now);
  // Heute Geübtes, das noch nicht wieder fällig ist, gilt als erledigt: Nach einem Abbruch
  // geht es mit den übrigen Kanji weiter statt mit denselben.
  const today = getTodayKey(new Date(now));
  const isDoneToday = (p: KanjiProgress) =>
    !isKanjiDue(p, now) && !!p.lastPracticedAt && getTodayKey(new Date(p.lastPracticedAt)) === today;

  const weakOrDue = pool
    .filter((k) => {
      const p = getKanjiProgress(progressMap, k.char);
      if (config.mode !== 'weak' && isDoneToday(p)) return false;
      return isKanjiDue(p, now) || isKanjiWeak(p);
    })
    .sort(byAge);
  const newLeft =
    config.mode === 'daily' && config.newPerDay
      ? Math.max(0, config.newPerDay - countNewToday(progressMap, now))
      : Infinity;
  const fresh = pool
    .filter((k) => {
      const p = getKanjiProgress(progressMap, k.char);
      return p.correctCount === 0 && p.wrongCount === 0 && !p.manualLearned;
    })
    .slice(0, newLeft);
  const rest = pool
    .filter((k) => {
      if (weakOrDue.includes(k)) return false;
      const p = getKanjiProgress(progressMap, k.char);
      return p.correctCount > 0 || p.wrongCount > 0 || p.manualLearned;
    })
    .sort(byAge);

  const selected = config.checkLevel
    ? shuffle(pool).slice(0, count)
    : config.mode === 'weak'
      ? weakOrDue.slice(0, count)
      : [...weakOrDue, ...fresh, ...rest].slice(0, count);

  const pickQuizTypeForStage = (k: KanjiEntry, srsStage: number, idx: number): KanjiQuizType => {
    if (config.mode === 'draw') return 'draw';
    if (config.checkLevel) return (['meaning', 'word_reading', 'context', 'all_readings'] as const)[idx % 4];
    if (srsStage <= 0) return idx % 2 === 0 ? 'meaning' : 'context';
    if (srsStage === 1) {
      if (getAllKanjiReadings(k).length >= 3 && idx % 2 === 0) return 'all_readings';
      return (['all_readings', 'context', 'word_reading'] as const)[idx % 3];
    }
    if (srsStage === 2) {
      return (['all_readings', 'word_reading', 'reading', 'meaning'] as const)[idx % 4];
    }
    // Vor allem Lesungen; die Bedeutung kommt ab und zu dran, damit sie nicht verloren geht.
    const hardCycle: KanjiQuizType[] = ['reading', 'word_reading', 'draw', 'reading', 'word_reading', 'meaning'];
    return hardCycle[idx % hardCycle.length];
  };

  return selected.map((k, idx) => {
    const prog = getKanjiProgress(progressMap, k.char);
    // Bisherige Antworten verschieben die Reihenfolge, sonst käme an erster Stelle immer dieselbe Aufgabenart.
    const turn = idx + (prog.srsStage > 0 ? prog.correctCount + prog.wrongCount : 0);
    const wanted = pickQuizTypeForStage(k, prog.srsStage, config.checkLevel ? idx : turn);
    const wordIndex = config.checkLevel
      ? idx % Math.max(1, k.words.length)
      : pickWordIndex(k, idx, false, progressMap);
    // Stecken in allen Wörtern noch neue Kanji, wird stattdessen die Lesung des Kanji selbst geübt.
    const type: KanjiQuizType =
      wanted === 'word_reading' && wordIndex === null ? (prog.srsStage <= 1 ? 'all_readings' : 'reading') : wanted;
    return {
      id: `${k.char}-${type}-${idx}`,
      char: k.char,
      type,
      ...(type === 'word_reading' && wordIndex !== null ? { wordIndex } : {}),
      ...(type === 'meaning' || type === 'context'
        ? { choices: buildChoices(k, allKanji, type) }
        : {}),
      ...(type === 'all_readings'
        ? { choices: buildAllReadingChoices(k, allKanji, progressMap) }
        : {}),
    };
  });
}

/** Zählt eine Antwort für Tagesziel, Verlauf und Streak (Session, Lesen und Vokabel-Quiz). */
export function recordDailyActivity(state: UserState, isCorrect: boolean): UserState {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const todayStats =
    state.todayStats.date === today
      ? {
          date: today,
          answered: state.todayStats.answered + 1,
          correct: state.todayStats.correct + (isCorrect ? 1 : 0),
        }
      : { date: today, answered: 1, correct: isCorrect ? 1 : 0 };

  let streakDays = state.streakDays;
  if (state.lastActiveDate !== today) {
    streakDays = state.lastActiveDate === yesterday ? streakDays + 1 : 1;
  }

  const prevHist = state.history?.[today] ?? { answered: 0, correct: 0 };
  const nextHistory = {
    ...(state.history ?? {}),
    [today]: {
      answered: prevHist.answered + 1,
      correct: prevHist.correct + (isCorrect ? 1 : 0),
    },
  };

  return {
    ...state,
    streakDays,
    lastActiveDate: today,
    todayStats,
    history: nextHistory,
    totalAnswered: state.totalAnswered + 1,
    totalCorrect: state.totalCorrect + (isCorrect ? 1 : 0),
    updatedAt: new Date().toISOString(),
  };
}

function getCorrectIntervalMs(prev: KanjiProgress, nextStage: number, now: number): number {
  if (nextStage < 5) return INTERVAL_HOURS[nextStage] * HOUR_MS;
  const previousMs = prev.srsStage >= 5 ? toTime(prev.nextDueAt) - toTime(prev.lastPracticedAt) : 0;
  return getMasteredInterval(MASTERED_INTERVAL_DAYS, previousMs / DAY_MS, isKanjiDue(prev, now)) * DAY_MS;
}

export function recordKanjiResult(
  state: UserState,
  char: string,
  isCorrect: boolean,
): UserState {
  const prev = getKanjiProgress(state.progress, char);
  const now = Date.now();
  const isNew = !isKanjiStarted(prev);
  const dayStart = getDayStart(prev.dayStart, getTodayKey(new Date(now)), prev.srsStage, isNew);
  const nextStage = getNextStage(prev.srsStage, dayStart, isCorrect);
  // Zusätzliches Üben am selben Tag hebt die Stufe nicht noch einmal und verschiebt auch den Termin nicht.
  const isExtra = isCorrect && nextStage === prev.srsStage && nextStage < 5;
  const intervalMs = isExtra
    ? INTERVAL_HOURS[Math.max(1, nextStage)] * HOUR_MS
    : isCorrect
      ? getCorrectIntervalMs(prev, nextStage, now)
      : 2 * HOUR_MS;
  const keepsDue = isExtra && !isKanjiDue(prev, now) && prev.nextDueAt;

  const updated: KanjiProgress = {
    ...prev,
    srsStage: nextStage,
    correctCount: prev.correctCount + (isCorrect ? 1 : 0),
    wrongCount: prev.wrongCount + (isCorrect ? 0 : 1),
    lastPracticedAt: new Date(now).toISOString(),
    nextDueAt: keepsDue || new Date(now + intervalMs).toISOString(),
    dayStart,
  };

  return {
    ...recordDailyActivity(state, isCorrect),
    progress: { ...state.progress, [char]: updated },
  };
}

export function toggleKanjiLearned(state: UserState, char: string, learned: boolean): UserState {
  const prev = getKanjiProgress(state.progress, char);
  const now = new Date().toISOString();
  const srsStage = learned ? Math.max(prev.srsStage, 3) : Math.min(prev.srsStage, 2);
  return {
    ...state,
    progress: {
      ...state.progress,
      [char]: {
        ...prev,
        manualLearned: learned,
        srsStage,
        dayStart: { day: getTodayKey(), stage: srsStage, isNew: false },
        // Der Abgleich nimmt den jüngeren Stand, sonst käme ein Abwählen von anderen Geräten zurück.
        lastPracticedAt: now,
      },
    },
    updatedAt: now,
  };
}

/** Übernimmt die geteilte Liste nur für Kanji ohne eigenen Stand, der eigene ist immer genauer. */
export function importLearnedKanji(state: UserState, chars: string[]): UserState {
  const missing = chars.filter((ch) => !state.progress[ch]);
  if (missing.length === 0) return state;
  const progress = { ...state.progress };
  for (const ch of missing) {
    progress[ch] = { ...getKanjiProgress({}, ch), manualLearned: true, srsStage: 3 };
  }
  return { ...state, progress };
}
