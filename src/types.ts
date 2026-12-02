/** 0 = Sunday … 6 = Saturday */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type ColorKey =
  | 'yellow'
  | 'red'
  | 'emerald'
  | 'green'
  | 'orange'
  | 'cyan'
  | 'amber'
  | 'rose'
  | 'purple'
  | 'teal'
  | 'blue'
  | 'violet'
  | 'pink'
  | 'slate';

export type HabitType = 'simple' | 'count' | 'quit';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'anytime';

export type Frequency =
  | { kind: 'daily' }
  | { kind: 'weekdays'; days: Weekday[] }
  | { kind: 'weekly'; times: number };

export interface Habit {
  id: string;
  name: string;
  emoji: string;
  color: ColorKey;
  type: HabitType;
  /** Units per day for count habits; ignored otherwise. */
  target: number;
  /** Unit label for count habits, for example "glasses". */
  unit: string;
  frequency: Frequency;
  timeOfDay: TimeOfDay;
  /** "HH:MM" in local time, or null for no reminder. */
  reminder: string | null;
  notes: string;
  /** Local date key (YYYY-MM-DD) the habit was created on. */
  createdAt: string;
  archived: boolean;
  order: number;
}

export interface HabitLog {
  /** `${habitId}:${date}` */
  id: string;
  habitId: string;
  date: string;
  /** simple: 1 = done. count: units completed. quit: 1 = slipped. */
  value: number;
  note: string;
  updatedAt: number;
}

export type MediaKind = 'photo' | 'audio';

export interface MediaRecord {
  id: string;
  entryId: string;
  kind: MediaKind;
  mime: string;
  data: ArrayBuffer;
  /** Seconds, for audio. */
  duration: number | null;
}

export interface JournalEntry {
  id: string;
  date: string;
  time: string;
  habitId: string | null;
  text: string;
  mediaIds: string[];
  createdAt: number;
  updatedAt: number;
}

export type ThemeMode = 'light' | 'dark' | 'system';
export type HomeView = 'streak' | 'list';

export interface Settings {
  id: 'settings';
  theme: ThemeMode;
  homeView: HomeView;
  weekStartsOn: 0 | 1;
  onboardingDone: boolean;
  lastBackupAt: number | null;
}

export interface Snapshot {
  habits: Habit[];
  logs: HabitLog[];
  entries: JournalEntry[];
  settings: Settings;
}

export type NewHabit = Omit<Habit, 'id' | 'createdAt' | 'order' | 'archived'>;
