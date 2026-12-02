import type { Habit } from '../types';
import { currentTime, parseTime, todayKey } from './date';
import { numericId } from './id';
import { bridge } from './native';
import { showNotification } from './notifications';
import { isDone, isScheduled, logId, type LogMap } from './streaks';

/** Bit set of weekdays, bit 0 = Sunday. 0 means every day. */
export function daysMask(habit: Habit): number {
  if (habit.frequency.kind !== 'weekdays') return 0;
  return habit.frequency.days.reduce<number>((mask, day) => mask | (1 << day), 0);
}

/** Pushes the complete reminder set to the Android shell. */
export function syncNativeReminders(habits: Habit[]): void {
  const b = bridge();
  if (!b) return;

  const items: Array<{ id: number; title: string; hour: number; minute: number; daysMask: number }> = [];
  for (const h of habits) {
    if (h.archived || !h.reminder) continue;
    const t = parseTime(h.reminder);
    if (!t) continue;
    items.push({ id: numericId(h.id), title: h.name, hour: t.hour, minute: t.minute, daysMask: daysMask(h) });
  }
  try {
    b.setReminders(JSON.stringify(items));
  } catch {
    // The shell is unavailable; the in-app scheduler still runs.
  }
}

/**
 * In-app reminders for the web version: while the tab is open, fires once per
 * habit per day at the reminder time. Returns a cleanup function.
 */
export function startWebReminders(
  getState: () => { habits: Habit[]; logs: LogMap },
  onFire: (habit: Habit) => void
): () => void {
  if (bridge()) return () => undefined;

  const tick = () => {
    const now = currentTime();
    const today = todayKey();
    const { habits, logs } = getState();

    for (const h of habits) {
      if (h.archived || h.reminder !== now) continue;
      if (!isScheduled(h, today)) continue;
      if (isDone(h, logs.get(logId(h.id, today)))) continue;

      const key = `habitly:reminded:${h.id}:${today}`;
      try {
        if (localStorage.getItem(key)) continue;
        localStorage.setItem(key, '1');
      } catch {
        // Storage is blocked; still notify, at most once per minute.
      }
      showNotification(`Time for ${h.name}`, 'Tap to tick it off');
      onFire(h);
    }
  };

  const timer = window.setInterval(tick, 20_000);
  return () => window.clearInterval(timer);
}
