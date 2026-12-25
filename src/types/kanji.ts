export type JlptLevel = 'N5' | 'N4';

export type KanjiCategoryId = 'basics' | 'time' | 'nature' | 'people' | 'actions' | 'society';

export type KanjiQuizType = 'meaning' | 'reading' | 'context' | 'draw';

export interface KanjiWord {
  jp: string;
  reading: string;
  de: string;
}

export interface KanjiEntry {
  char: string;
  level: JlptLevel;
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
}

export interface DailyStats {
  date: string;
  answered: number;
  correct: number;
}

export type ColorSchemePreference = 'system' | 'light' | 'dark';

export interface AppSettings {
  romajiConverterEnabled: boolean;
  dailyGoal: number;
  levelFilter: 'all' | JlptLevel;
  colorScheme: ColorSchemePreference;
}

export interface UserState {
  version: number;
  progress: Record<string, KanjiProgress>;
  streakDays: number;
  lastActiveDate: string | null;
  todayStats: DailyStats;
  totalAnswered: number;
  totalCorrect: number;
  lastSyncedAt: string | null;
  settings: AppSettings;
}

export interface KanjiSessionCard {
  id: string;
  char: string;
  type: KanjiQuizType;
  choices?: string[]; // Used by 'meaning' and 'context'
}
