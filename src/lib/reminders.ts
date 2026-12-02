import type { Habit } from '../types';
import { addDays, currentTime, parseTime, startOfWeek, todayKey } from './date';
import { numericId } from './id';
import { bridge } from './native';
import { showNotification } from './notifications';
import { isDone, isScheduled, logId, type LogMap } from './streaks';

/** Bit set of weekdays, bit 0 = Sunday. 0 means every day. */
export function daysMask(habit: Habit): number {
  if (habit.frequency.kind !== 'weekdays') return 0;
  return habit.frequency.days.reduce<number>((mask, day) => mask | (1 << day), 0);
}

/**
 * Last day on which the reminder should stay quiet, or '' if it should fire.
 * - simple/count habits already done today: today
 * - weekly habits whose target is met this week: the end of the week
 * - quit habits: never skipped (the reminder is encouragement)
 */
export function skipUntil(habit: Habit, logs: LogMap, today: string): string {
  if (habit.type === 'quit') return '';
  if (habit.frequency.kind === 'weekly') {
    // Weekly targets count Monday-to-Sunday weeks, as the streak maths does.
    const start = startOfWeek(today, 1);
    let done = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(start, i);
      if (d > today) break;
      if (isDone(habit, logs.get(logId(habit.id, d)))) done++;
    }
    if (done >= habit.frequency.times) return addDays(start, 6);
  }
  return isDone(habit, logs.get(logId(habit.id, today))) ? today : '';
}

export interface NativeReminder {
  id: number;
  habitId: string;
  title: string;
  kind: Habit['type'];
  hour: number;
  minute: number;
  daysMask: number;
  skipUntil: string;
}

export function buildNativeReminders(habits: Habit[], logs: LogMap, today: string): NativeReminder[] {
  const items: NativeReminder[] = [];
  for (const h of habits) {
    if (h.archived || !h.reminder) continue;
    const t = parseTime(h.reminder);
    if (!t) continue;
    items.push({
      id: numericId(h.id),
      habitId: h.id,
      title: h.name,
      kind: h.type,
      hour: t.hour,
      minute: t.minute,
      daysMask: daysMask(h),
      skipUntil: skipUntil(h, logs, today),
    });
  }
  return items;
}

/** Pushes the complete reminder set, with today's progress, to the Android shell. */
export function syncNativeReminders(habits: Habit[], logs: LogMap = new Map(), today: string = todayKey()): void {
  const b = bridge();
  if (!b) return;
  try {
    b.setReminders(JSON.stringify(buildNativeReminders(habits, logs, today)));
  } catch {
    // The shell is unavailable; nothing else to do.
  }
}

/** Reads and clears ticks made from notification buttons while the app was closed. */
export function takePendingActions(): Array<{ habitId: string; date: string }> {
  const b = bridge();
  if (!b || typeof b.takePendingActions !== 'function') return [];
  try {
    const parsed: unknown = JSON.parse(b.takePendingActions());
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is { habitId: string; date: string } =>
        !!x && typeof x.habitId === 'string' && typeof x.date === 'string'
    );
  } catch {
    return [];
  }
}

function minutesOf(hhmm: string): number {
  const t = parseTime(hhmm);
  return t ? t.hour * 60 + t.minute : -1;
}

/** How late a web reminder may still fire, for tabs whose timers were throttled. */
const CATCH_UP_MINUTES = 60;

/**
 * In-app reminders for the web version: while the tab is open, fires once per
 * habit per day, at or shortly after the reminder time. Returns a cleanup function.
 */
export function startWebReminders(
  getState: () => { habits: Habit[]; logs: LogMap },
  onFire: (habit: Habit) => void
): () => void {
  if (bridge()) return () => undefined;

  const tick = () => {
    const now = minutesOf(currentTime());
    const today = todayKey();
    const { habits, logs } = getState();

    for (const h of habits) {
      if (h.archived || !h.reminder) continue;
      const due = minutesOf(h.reminder);
      if (due < 0 || now < due || now - due > CATCH_UP_MINUTES) continue;
      if (!isScheduled(h, today)) continue;
      if (skipUntil(h, logs, today) >= today) continue;

      const key = `habitly:reminded:${h.id}:${today}`;
      try {
        if (localStorage.getItem(key)) continue;
        localStorage.setItem(key, '1');
      } catch {
        // Storage is blocked; the check below still limits it to the due minute.
        if (now !== due) continue;
      }
      if (h.type === 'quit') showNotification(`Stay on track: ${h.name}`, 'Keep your clean streak going today');
      else showNotification(`Time for ${h.name}`, 'Tap to tick it off');
      onFire(h);
    }
  };

  tick();
  const timer = window.setInterval(tick, 20_000);
  return () => window.clearInterval(timer);
}
