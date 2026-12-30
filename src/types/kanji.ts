import type { DayStart } from '../utils/dailyStage';

export type JlptLevel = 'N5' | 'N4';

/** `Extra` = above the usual N4 lists, not needed for the exam. */
export type KanjiLevel = JlptLevel | 'Extra';

export type KanjiCategoryId = 'basics' | 'time' | 'nature' | 'people' | 'actions' | 'society';

export type KanjiQuizType = 'meaning' | 'reading' | 'all_readings' | 'word_reading' | 'context' | 'draw';

export interface KanjiWord {
  jp: string;
  reading: string;
  de: string;
}

export interface KanjiEntry {
  char: string;
  level: KanjiLevel;
  category: KanjiCategoryId;
  meaningDe: string[];
  onyomi: string[];
  kunyomi: string[];
  strokes: number;
  mnemonicDe: string;
  words: KanjiWord[];
}

export interface KanjiProgress {
  srsStage: number; // 0 (neu) bis 5 (gemeistert)
  manualLearned: boolean;
  correctCount: number;
  wrongCount: number;
  lastPracticedAt: string | null;
  nextDueAt: string | null;
  /** Fehlt in Ständen älterer Versionen. */
  dayStart?: DayStart;
}

export interface DailyStats {
  date: string;
  answered: number;
  correct: number;
}

export type ColorSchemePreference = 'system' | 'light' | 'dark';

export type VocabHelpMode = 'dynamic' | 'always' | 'off';

export type TtsSpeed = 'slow' | 'normal';

export interface VocabProgress {
  exposures: number;
  lookups: number;
  known: boolean;
  lastSeenAt: string | null;
  /** Letzter Neubeginn des Zählers (nachgeschlagen oder abgehakt); fehlt in Ständen älterer Versionen. */
  resetAt?: string | null;
  /** Ohne Hilfe gelesen, je App; die Summe ist `exposures`. */
  seen?: { before: number; kanji: number; bunpou: number };
  /** Letzte bestandene Wiederholung, sobald das Wort gekonnt ist. */
  review?: VocabReview | null;
}

export interface VocabReview {
  /** Wie viele Wiederholungen in Folge geklappt haben; davon hängt der nächste Abstand ab. */
  step: number;
  dueAt: string;
  at: string;
}

export interface HistoryDayStats {
  answered: number;
  correct: number;
}

export interface ReadingPassageProgress {
  bestScore: number;
  total: number;
  passed: boolean;
  completedAt: string;
}

export interface AppSettings {
  romajiConverterEnabled: boolean;
  vocabHelpMode: VocabHelpMode;
  dailyGoal: number;
  /** So viele neue Kanji stellt die Tages-Session höchstens am Tag vor; 0 = ohne Grenze. */
  newPerDay: number;
  levelFilter: 'all' | KanjiLevel;
  colorScheme: ColorSchemePreference;
  ttsSpeed: TtsSpeed;
  autoSpeak: boolean;
  hapticsEnabled: boolean;
}

export interface UserState {
  version: number;
  progress: Record<string, KanjiProgress>;
  vocabKnowledge: Record<string, VocabProgress>;
  seenIntroIds: string[];
  streakDays: number;
  lastActiveDate: string | null;
  todayStats: DailyStats;
  history: Record<string, HistoryDayStats>;
  totalAnswered: number;
  totalCorrect: number;
  passedChecks: JlptLevel[];
  readingProgress: Record<string, ReadingPassageProgress>;
  lastSyncedAt: string | null;
  updatedAt: string;
  /** Letztes Zurücksetzen, gilt für Kanji- und Bunpou-Trainer gemeinsam; älterer Fortschritt zählt nicht mehr. */
  resetAt?: string | null;
  settings: AppSettings;
}

export interface KanjiSessionCard {
  id: string;
  char: string;
  type: KanjiQuizType;
  wordIndex?: number;
  choices?: string[]; // Used by 'meaning' and 'context'
}
