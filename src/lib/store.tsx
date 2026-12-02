import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useToast } from '../components/Toast';
import type { Habit, HabitLog, JournalEntry, MediaRecord, NewHabit, Settings } from '../types';
import { applyBackup, saveAutoBackup, type BackupFile } from './backup';
import { todayKey } from './date';
import * as db from './db';
import { uid } from './id';
import { startWebReminders, syncNativeReminders, takePendingActions } from './reminders';
import { isDone, logId, type LogMap } from './streaks';
import { useTodayKey } from './useToday';

export interface NewMedia {
  kind: 'photo' | 'audio';
  mime: string;
  data: ArrayBuffer;
  duration: number | null;
}

export interface EntryInput {
  date: string;
  time: string;
  habitId: string | null;
  text: string;
  media: NewMedia[];
}

interface StoreValue {
  ready: boolean;
  error: string | null;
  habits: Habit[];
  logs: LogMap;
  entries: JournalEntry[];
  settings: Settings;

  addHabit(input: NewHabit): Promise<Habit>;
  updateHabit(id: string, patch: Partial<Habit>): Promise<void>;
  deleteHabit(id: string): Promise<void>;

  setLogValue(habitId: string, date: string, value: number, note?: string): Promise<void>;
  toggleDone(habitId: string, date: string): Promise<void>;
  stepCount(habitId: string, date: string, delta: number): Promise<void>;
  toggleSlip(habitId: string, date: string): Promise<void>;

  addEntry(input: EntryInput): Promise<JournalEntry>;
  updateEntry(id: string, input: EntryInput, keepMediaIds: string[]): Promise<void>;
  deleteEntry(id: string): Promise<void>;

  updateSettings(patch: Partial<Settings>): Promise<void>;
  importBackup(file: BackupFile, mode: 'replace' | 'merge'): Promise<void>;
  resetAll(): Promise<void>;
  reload(): Promise<void>;
}

const AUTO_BACKUP_INTERVAL_MS = 24 * 60 * 60 * 1000;
const AUTO_BACKUP_KEEP = 3;

const StoreContext = createContext<StoreValue | null>(null);

function sortHabits(list: Habit[]): Habit[] {
  return [...list].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

function sortEntries(list: JournalEntry[]): JournalEntry[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    if (a.time !== b.time) return b.time.localeCompare(a.time);
    return b.createdAt - a.createdAt;
  });
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { push } = useToast();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logList, setLogList] = useState<HabitLog[]>([]);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [settings, setSettings] = useState<Settings>(db.DEFAULT_SETTINGS);

  const load = useCallback(async () => {
    try {
      const snapshot = await db.loadAll();
      setHabits(sortHabits(snapshot.habits));
      setLogList(snapshot.logs);
      setEntries(sortEntries(snapshot.entries));
      setSettings(snapshot.settings);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const logs = useMemo<LogMap>(() => new Map(logList.map((l) => [l.id, l])), [logList]);

  const today = useTodayKey();

  // Keep the Android alarms in step with the habits and today's progress, so a
  // reminder stays quiet once its habit is done. Skipped if storage failed to
  // load, which would otherwise cancel every alarm.
  useEffect(() => {
    if (!ready || error) return;
    syncNativeReminders(habits, logs, today);
  }, [ready, error, habits, logs, today]);

  // In-app reminders for the web version.
  const latest = useRef({ habits, logs });
  latest.current = { habits, logs };
  useEffect(() => {
    if (!ready) return;
    return startWebReminders(
      () => latest.current,
      (habit) => push(`Time for ${habit.name}`, 'info')
    );
  }, [ready, push]);

  // One local snapshot per day, so there is always something to restore.
  useEffect(() => {
    if (!ready || error) return;
    const hasData = habits.length > 0 || entries.length > 0;
    const last = settings.lastBackupAt ?? 0;
    if (!hasData || Date.now() - last < AUTO_BACKUP_INTERVAL_MS) return;

    let cancelled = false;
    void (async () => {
      const record = await saveAutoBackup(AUTO_BACKUP_KEEP);
      if (cancelled || !record) return;
      const next: Settings = { ...settings, lastBackupAt: record.createdAt };
      await db.putSettings(next);
      setSettings(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, error, habits.length, entries.length, settings]);

  const addHabit = useCallback(async (input: NewHabit): Promise<Habit> => {
    // Read the order from the database so several habits added in a row do not
    // collide on the same slot.
    const existing = await db.getAllHabits();
    const order = existing.reduce((max, h) => Math.max(max, h.order), -1) + 1;
    const habit: Habit = {
      ...input,
      id: uid(),
      createdAt: todayKey(),
      archived: false,
      order,
    };
    await db.putHabit(habit);
    setHabits((prev) => sortHabits([...prev, habit]));
    return habit;
  }, []);

  const updateHabit = useCallback(
    async (id: string, patch: Partial<Habit>): Promise<void> => {
      const current = habits.find((h) => h.id === id);
      if (!current) return;
      const next: Habit = { ...current, ...patch };
      await db.putHabit(next);
      setHabits((prev) => sortHabits(prev.map((h) => (h.id === id ? next : h))));
    },
    [habits]
  );

  const deleteHabit = useCallback(async (id: string): Promise<void> => {
    await db.deleteHabitCascade(id);
    setHabits((prev) => prev.filter((h) => h.id !== id));
    setLogList((prev) => prev.filter((l) => l.habitId !== id));
    setEntries((prev) => prev.map((e) => (e.habitId === id ? { ...e, habitId: null } : e)));
  }, []);

  const setLogValue = useCallback(
    async (habitId: string, date: string, value: number, note = ''): Promise<void> => {
      const id = logId(habitId, date);
      const clean = Math.max(0, value);
      if (clean === 0 && note === '') {
        await db.deleteLog(id);
        setLogList((prev) => prev.filter((l) => l.id !== id));
        return;
      }
      const log: HabitLog = { id, habitId, date, value: clean, note, updatedAt: Date.now() };
      await db.putLog(log);
      setLogList((prev) => [...prev.filter((l) => l.id !== id), log]);
    },
    []
  );

  // Apply "Mark as done" presses from Android notifications: on start, and
  // whenever the app comes back to the foreground.
  const habitsRef = useRef(habits);
  habitsRef.current = habits;
  useEffect(() => {
    if (!ready || error) return;
    let busy = false;
    const apply = async () => {
      if (busy) return;
      busy = true;
      try {
        for (const { habitId, date } of takePendingActions()) {
          const habit = habitsRef.current.find((h) => h.id === habitId);
          if (!habit || habit.type === 'quit') continue;
          const current = await db.getLog(logId(habitId, date));
          if (isDone(habit, current)) continue;
          const target = habit.type === 'count' ? Math.max(1, habit.target) : 1;
          await setLogValue(habitId, date, target, current?.note ?? '');
        }
      } finally {
        busy = false;
      }
    };
    void apply();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void apply();
    };
    window.addEventListener('habitly:resume', apply);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('habitly:resume', apply);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ready, error, setLogValue]);

  // These three read the stored value first, so two quick taps both count.
  const toggleDone = useCallback(
    async (habitId: string, date: string): Promise<void> => {
      const habit = habits.find((h) => h.id === habitId);
      if (!habit) return;
      const current = await db.getLog(logId(habitId, date));
      const target = habit.type === 'count' ? Math.max(1, habit.target) : 1;
      const done = isKept(habit.type, current?.value ?? 0, target);
      await setLogValue(habitId, date, done ? 0 : target, current?.note ?? '');
    },
    [habits, setLogValue]
  );

  const stepCount = useCallback(
    async (habitId: string, date: string, delta: number): Promise<void> => {
      const current = await db.getLog(logId(habitId, date));
      await setLogValue(habitId, date, (current?.value ?? 0) + delta, current?.note ?? '');
    },
    [setLogValue]
  );

  const toggleSlip = useCallback(
    async (habitId: string, date: string): Promise<void> => {
      const current = await db.getLog(logId(habitId, date));
      const slipped = !!current && current.value > 0;
      await setLogValue(habitId, date, slipped ? 0 : 1, current?.note ?? '');
    },
    [setLogValue]
  );

  const addEntry = useCallback(async (input: EntryInput): Promise<JournalEntry> => {
    const now = Date.now();
    const entry: JournalEntry = {
      id: uid(),
      date: input.date,
      time: input.time,
      habitId: input.habitId,
      text: input.text,
      mediaIds: [],
      createdAt: now,
      updatedAt: now,
    };
    const media: MediaRecord[] = input.media.map((m) => ({
      id: uid(),
      entryId: entry.id,
      kind: m.kind,
      mime: m.mime,
      data: m.data,
      duration: m.duration,
    }));
    entry.mediaIds = media.map((m) => m.id);
    await db.putEntryWithMedia(entry, media);
    setEntries((prev) => sortEntries([entry, ...prev]));
    return entry;
  }, []);

  const updateEntry = useCallback(
    async (id: string, input: EntryInput, keepMediaIds: string[]): Promise<void> => {
      const current = entries.find((e) => e.id === id);
      if (!current) return;
      const added: MediaRecord[] = input.media.map((m) => ({
        id: uid(),
        entryId: id,
        kind: m.kind,
        mime: m.mime,
        data: m.data,
        duration: m.duration,
      }));
      const next: JournalEntry = {
        ...current,
        date: input.date,
        time: input.time,
        habitId: input.habitId,
        text: input.text,
        mediaIds: [...keepMediaIds, ...added.map((m) => m.id)],
        updatedAt: Date.now(),
      };
      const removed = current.mediaIds.filter((m) => !keepMediaIds.includes(m));
      await db.updateEntryWithMedia(next, added, removed);
      setEntries((prev) => sortEntries(prev.map((e) => (e.id === id ? next : e))));
    },
    [entries]
  );

  const deleteEntry = useCallback(async (id: string): Promise<void> => {
    await db.deleteEntryCascade(id);
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<Settings>): Promise<void> => {
      const next: Settings = { ...settings, ...patch, id: 'settings' };
      await db.putSettings(next);
      setSettings(next);
    },
    [settings]
  );

  const importBackup = useCallback(
    async (file: BackupFile, mode: 'replace' | 'merge'): Promise<void> => {
      await applyBackup(file, mode);
      await load();
    },
    [load]
  );

  const resetAll = useCallback(async (): Promise<void> => {
    await db.clearAll();
    await load();
  }, [load]);

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      error,
      habits,
      logs,
      entries,
      settings,
      addHabit,
      updateHabit,
      deleteHabit,
      setLogValue,
      toggleDone,
      stepCount,
      toggleSlip,
      addEntry,
      updateEntry,
      deleteEntry,
      updateSettings,
      importBackup,
      resetAll,
      reload: load,
    }),
    [
      ready,
      error,
      habits,
      logs,
      entries,
      settings,
      addHabit,
      updateHabit,
      deleteHabit,
      setLogValue,
      toggleDone,
      stepCount,
      toggleSlip,
      addEntry,
      updateEntry,
      deleteEntry,
      updateSettings,
      importBackup,
      resetAll,
      load,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

function isKept(type: Habit['type'], value: number, target: number): boolean {
  if (type === 'count') return value >= target;
  return value >= 1;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
