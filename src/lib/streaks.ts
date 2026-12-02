import type { Frequency, Habit, HabitLog, Weekday } from '../types';
import { addDays, diffDays, maxKey, rangeKeys, startOfWeek, weekdayOf } from './date';

export type LogMap = Map<string, HabitLog>;

export function logId(habitId: string, date: string): string {
  return `${habitId}:${date}`;
}

/** Whether the habit is expected on this date. */
export function isScheduled(habit: Habit, date: string): boolean {
  const f = habit.frequency;
  if (f.kind === 'weekdays') return f.days.includes(weekdayOf(date));
  return true;
}

/**
 * Whether the habit counts as kept on this date.
 * A quit habit is "kept" on every day without a slip.
 */
export function isDone(habit: Habit, log: HabitLog | undefined): boolean {
  if (habit.type === 'quit') return !log || log.value <= 0;
  if (!log) return false;
  if (habit.type === 'count') return log.value >= Math.max(1, habit.target);
  return log.value >= 1;
}

/** 0..1 progress towards the day's target. */
export function progress(habit: Habit, log: HabitLog | undefined): number {
  if (habit.type === 'quit') return log && log.value > 0 ? 0 : 1;
  if (!log) return 0;
  if (habit.type === 'count') return Math.min(1, log.value / Math.max(1, habit.target));
  return log.value >= 1 ? 1 : 0;
}

function weeklyTimes(habit: Habit): number {
  return habit.frequency.kind === 'weekly' ? Math.max(1, Math.round(habit.frequency.times)) : 1;
}

function doneInRange(habit: Habit, logs: LogMap, from: string, to: string): number {
  let n = 0;
  for (const d of rangeKeys(from, to)) {
    if (isDone(habit, logs.get(logId(habit.id, d)))) n++;
  }
  return n;
}

function slips(habit: Habit, logs: LogMap, from?: string, to?: string): string[] {
  const out: string[] = [];
  logs.forEach((log) => {
    if (log.habitId !== habit.id || log.value <= 0) return;
    if (from && log.date < from) return;
    if (to && log.date > to) return;
    out.push(log.date);
  });
  return out.sort();
}

/**
 * Current streak.
 * - simple / count: consecutive scheduled days kept, ending today. Today not
 *   being done yet does not break the streak.
 * - weekly: consecutive weeks that met the weekly target.
 * - quit: days since the last slip.
 */
export function currentStreak(habit: Habit, logs: LogMap, today: string): number {
  if (habit.type === 'quit') {
    const all = slips(habit, logs, undefined, today);
    const last = all.length ? all[all.length - 1] : habit.createdAt;
    return Math.max(0, diffDays(last, today));
  }

  if (habit.frequency.kind === 'weekly') {
    const times = weeklyTimes(habit);
    const firstWeek = startOfWeek(habit.createdAt, 1);
    const thisWeek = startOfWeek(today, 1);
    let streak = 0;
    let week = thisWeek;
    while (week >= firstWeek) {
      const done = doneInRange(habit, logs, week, addDays(week, 6));
      const open = week === thisWeek || week === firstWeek;
      if (done >= times) streak++;
      else if (!open) break;
      week = addDays(week, -7);
    }
    return streak;
  }

  let streak = 0;
  let cursor = today;
  while (cursor >= habit.createdAt) {
    if (isScheduled(habit, cursor)) {
      const done = isDone(habit, logs.get(logId(habit.id, cursor)));
      if (done) streak++;
      else if (cursor !== today) break;
    }
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Longest streak the habit has ever reached. */
export function bestStreak(habit: Habit, logs: LogMap, today: string): number {
  if (habit.type === 'quit') {
    let best = 0;
    let prev = habit.createdAt;
    let first = true;
    for (const s of slips(habit, logs, undefined, today)) {
      // Days between two slips exclude the earlier slip day itself.
      best = Math.max(best, diffDays(prev, s) - (first ? 0 : 1));
      prev = s;
      first = false;
    }
    return Math.max(best, diffDays(prev, today));
  }

  if (habit.frequency.kind === 'weekly') {
    const times = weeklyTimes(habit);
    const firstWeek = startOfWeek(habit.createdAt, 1);
    const thisWeek = startOfWeek(today, 1);
    let best = 0;
    let run = 0;
    let week = firstWeek;
    while (week <= thisWeek) {
      const done = doneInRange(habit, logs, week, addDays(week, 6));
      const open = week === thisWeek || week === firstWeek;
      if (done >= times) {
        run++;
        best = Math.max(best, run);
      } else if (!open) {
        run = 0;
      }
      week = addDays(week, 7);
    }
    return best;
  }

  let best = 0;
  let run = 0;
  for (const d of rangeKeys(habit.createdAt, today)) {
    if (!isScheduled(habit, d)) continue;
    if (isDone(habit, logs.get(logId(habit.id, d)))) {
      run++;
      best = Math.max(best, run);
    } else if (d !== today) {
      run = 0;
    }
  }
  return best;
}

/** Share of the last `windowDays` that the habit was kept, 0..1. */
export function completionRate(
  habit: Habit,
  logs: LogMap,
  today: string,
  windowDays = 30
): number {
  const from = maxKey(addDays(today, -(windowDays - 1)), habit.createdAt);
  if (from > today) return 0;
  const total = diffDays(from, today) + 1;

  if (habit.type === 'quit') {
    return Math.max(0, 1 - slips(habit, logs, from, today).length / total);
  }

  if (habit.frequency.kind === 'weekly') {
    const weeks = Math.max(1, Math.ceil(total / 7));
    return Math.min(1, doneInRange(habit, logs, from, today) / (weeklyTimes(habit) * weeks));
  }

  let scheduled = 0;
  let done = 0;
  for (const d of rangeKeys(from, today)) {
    if (!isScheduled(habit, d)) continue;
    const ok = isDone(habit, logs.get(logId(habit.id, d)));
    if (d === today && !ok) continue; // today is still open
    scheduled++;
    if (ok) done++;
  }
  return scheduled === 0 ? 0 : done / scheduled;
}

/** Total days kept since the habit was created. */
export function totalKept(habit: Habit, logs: LogMap, today: string): number {
  if (habit.type === 'quit') {
    const days = diffDays(habit.createdAt, today) + 1;
    return Math.max(0, days - slips(habit, logs, undefined, today).length);
  }
  let n = 0;
  logs.forEach((log) => {
    if (log.habitId === habit.id && log.date <= today && isDone(habit, log)) n++;
  });
  return n;
}

export interface DayState {
  date: string;
  scheduled: boolean;
  done: boolean;
}

/** The last `n` days, oldest first. */
export function recentDays(habit: Habit, logs: LogMap, today: string, n: number): DayState[] {
  const out: DayState[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    out.push({
      date,
      scheduled: isScheduled(habit, date),
      done: isDone(habit, logs.get(logId(habit.id, date))),
    });
  }
  return out;
}

/** Progress for the habits that have something to tick off on a date. */
export function daySummary(
  habits: Habit[],
  logs: LogMap,
  date: string
): { total: number; done: number } {
  let total = 0;
  let done = 0;
  for (const h of habits) {
    if (h.archived || h.type === 'quit' || !isScheduled(h, date)) continue;
    total++;
    if (isDone(h, logs.get(logId(h.id, date)))) done++;
  }
  return { total, done };
}

export function streakUnit(habit: Habit): 'day' | 'week' {
  return habit.frequency.kind === 'weekly' && habit.type !== 'quit' ? 'week' : 'day';
}

export function streakLabel(habit: Habit, streak: number): string {
  const unit = streakUnit(habit);
  const plural = streak === 1 ? '' : 's';
  if (habit.type === 'quit') return `${streak} ${unit}${plural} clean`;
  return `${streak} ${unit}${plural}`;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function describeFrequency(f: Frequency, weekStartsOn: 0 | 1 = 1): string {
  if (f.kind === 'daily') return 'Every day';
  if (f.kind === 'weekly') return `${Math.max(1, f.times)}× a week`;

  const days = f.days;
  if (days.length === 7) return 'Every day';
  if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d as Weekday))) {
    return 'Weekdays';
  }
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends';
  if (days.length === 0) return 'Every day';

  const order = (d: number) => (d - weekStartsOn + 7) % 7;
  return [...days]
    .sort((a, b) => order(a) - order(b))
    .map((d) => DAY_NAMES[d])
    .join(', ');
}
