export type JlptLevel = 'N5' | 'N4';

export type KanjiCategoryId = 'basics' | 'time' | 'nature' | 'people' | 'actions' | 'society';

export type KanjiQuizType = 'meaning' | 'reading' | 'all_readings' | 'word_reading' | 'context' | 'draw';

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

export type VocabHelpMode = 'dynamic' | 'always' | 'off';

export type TtsSpeed = 'slow' | 'normal';

export interface VocabProgress {
  exposures: number;
  lookups: number;
  known: boolean;
  lastSeenAt: string | null;
}

export interface AppSettings {
  romajiConverterEnabled: boolean;
  vocabHelpMode: VocabHelpMode;
  dailyGoal: number;
  levelFilter: 'all' | JlptLevel;
  colorScheme: ColorSchemePreference;
  ttsSpeed: TtsSpeed;
  autoSpeak: boolean;
}

export interface UserState {
  version: number;
  progress: Record<string, KanjiProgress>;
  vocabKnowledge: Record<string, VocabProgress>;
  seenIntroIds: string[];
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
  wordIndex?: number;
  choices?: string[]; // Used by 'meaning' and 'context'
}
