import { describe, expect, it } from 'vitest';
import type { Habit, HabitLog } from '../types';
import {
  bestStreak,
  completionRate,
  currentStreak,
  daySummary,
  describeFrequency,
  isDone,
  recentDays,
  streakLabel,
  totalKept,
  type LogMap,
} from '../lib/streaks';

const TODAY = '2026-12-02'; // Wednesday

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h1',
    name: 'Test',
    emoji: '✅',
    color: 'violet',
    type: 'simple',
    target: 1,
    unit: '',
    frequency: { kind: 'daily' },
    timeOfDay: 'anytime',
    reminder: null,
    notes: '',
    createdAt: '2026-11-20',
    archived: false,
    order: 0,
    ...overrides,
  };
}

function makeLogs(habitId: string, dates: string[], value = 1): LogMap {
  const map: LogMap = new Map();
  for (const date of dates) {
    const log: HabitLog = { id: `${habitId}:${date}`, habitId, date, value, note: '', updatedAt: 0 };
    map.set(log.id, log);
  }
  return map;
}

describe('currentStreak', () => {
  it('counts consecutive days and ignores an unfinished today', () => {
    const habit = makeHabit();
    const logs = makeLogs('h1', ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01']);
    expect(currentStreak(habit, logs, TODAY)).toBe(4);
  });

  it('includes today once it is done', () => {
    const habit = makeHabit();
    const logs = makeLogs('h1', ['2026-11-30', '2026-12-01', '2026-12-02']);
    expect(currentStreak(habit, logs, TODAY)).toBe(3);
  });

  it('stops at a missed day', () => {
    const habit = makeHabit();
    const logs = makeLogs('h1', ['2026-11-28', '2026-11-29', '2026-12-01']);
    expect(currentStreak(habit, logs, TODAY)).toBe(1);
  });

  it('never looks before the habit was created', () => {
    const habit = makeHabit({ createdAt: '2026-12-02' });
    expect(currentStreak(habit, new Map(), TODAY)).toBe(0);
    expect(currentStreak(habit, makeLogs('h1', ['2026-12-02']), TODAY)).toBe(1);
  });

  it('skips days the habit is not scheduled on', () => {
    const habit = makeHabit({ frequency: { kind: 'weekdays', days: [1, 2, 3, 4, 5] } });
    // Fri 27, Mon 30, Tue 1; the weekend is not scheduled.
    const logs = makeLogs('h1', ['2026-11-27', '2026-11-30', '2026-12-01']);
    expect(currentStreak(habit, logs, TODAY)).toBe(3);
  });

  it('needs the full target for count habits', () => {
    const habit = makeHabit({ type: 'count', target: 3, unit: 'glasses' });
    expect(currentStreak(habit, makeLogs('h1', ['2026-12-01'], 2), TODAY)).toBe(0);
    expect(currentStreak(habit, makeLogs('h1', ['2026-12-01'], 3), TODAY)).toBe(1);
  });

  it('counts weeks for weekly habits', () => {
    const habit = makeHabit({ frequency: { kind: 'weekly', times: 3 } });
    // Week of Mon 23 Nov: three days kept. This week: one so far.
    const logs = makeLogs('h1', ['2026-11-23', '2026-11-25', '2026-11-27', '2026-11-30']);
    expect(currentStreak(habit, logs, TODAY)).toBe(1);
    // This week reaches the target too.
    const more = makeLogs('h1', ['2026-11-23', '2026-11-25', '2026-11-27', '2026-11-30', '2026-12-01', '2026-12-02']);
    expect(currentStreak(habit, more, TODAY)).toBe(2);
  });

  it('counts days since the last slip for quit habits', () => {
    const habit = makeHabit({ type: 'quit' });
    const logs = makeLogs('h1', ['2026-11-25']);
    expect(currentStreak(habit, logs, TODAY)).toBe(7);
    expect(currentStreak(habit, new Map(), TODAY)).toBe(12);
    expect(currentStreak(habit, makeLogs('h1', [TODAY]), TODAY)).toBe(0);
  });
});

describe('bestStreak', () => {
  it('finds the longest run in the history', () => {
    const habit = makeHabit();
    const logs = makeLogs('h1', [
      '2026-11-20',
      '2026-11-21',
      '2026-11-22',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
    ]);
    expect(bestStreak(habit, logs, TODAY)).toBe(5);
  });

  it('measures the longest clean stretch for quit habits', () => {
    const habit = makeHabit({ type: 'quit', createdAt: '2026-11-01' });
    const logs = makeLogs('h1', ['2026-11-05', '2026-11-20']);
    // 4 days before the first slip, 14 between slips, 12 since the last.
    expect(bestStreak(habit, logs, TODAY)).toBe(14);
  });
});

describe('completionRate', () => {
  it('measures kept days over scheduled days', () => {
    const habit = makeHabit({ createdAt: '2026-11-30' });
    const logs = makeLogs('h1', ['2026-11-30', '2026-12-01']);
    // 30 Nov and 1 Dec kept; 2 Dec is still open.
    expect(completionRate(habit, logs, TODAY, 30)).toBe(1);
  });

  it('returns zero for a new habit with nothing done', () => {
    const habit = makeHabit({ createdAt: '2026-12-01' });
    expect(completionRate(habit, new Map(), TODAY, 30)).toBe(0);
  });

  it('counts slip-free days for quit habits', () => {
    const habit = makeHabit({ type: 'quit', createdAt: '2026-11-28' });
    const logs = makeLogs('h1', ['2026-11-29']);
    // Five days from 28 Nov to 2 Dec, one slip.
    expect(completionRate(habit, logs, TODAY, 30)).toBeCloseTo(0.8);
  });
});

describe('helpers', () => {
  it('treats a quit habit as kept on days without a slip', () => {
    const habit = makeHabit({ type: 'quit' });
    expect(isDone(habit, undefined)).toBe(true);
    expect(isDone(habit, makeLogs('h1', [TODAY]).get('h1:2026-12-02'))).toBe(false);
  });

  it('summarises a day without quit or archived habits', () => {
    const simple = makeHabit({ id: 'a' });
    const quit = makeHabit({ id: 'b', type: 'quit' });
    const archived = makeHabit({ id: 'c', archived: true });
    const logs = makeLogs('a', [TODAY]);
    expect(daySummary([simple, quit, archived], logs, TODAY)).toEqual({ total: 1, done: 1 });
  });

  it('lists recent days oldest first', () => {
    const habit = makeHabit();
    const days = recentDays(habit, makeLogs('h1', ['2026-12-01']), TODAY, 3);
    expect(days.map((d) => d.date)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02']);
    expect(days.map((d) => d.done)).toEqual([false, true, false]);
  });

  it('counts total days kept', () => {
    const habit = makeHabit();
    const logs = makeLogs('h1', ['2026-11-20', '2026-11-21', '2026-12-01']);
    expect(totalKept(habit, logs, TODAY)).toBe(3);
  });

  it('labels streaks', () => {
    expect(streakLabel(makeHabit(), 1)).toBe('1 day');
    expect(streakLabel(makeHabit(), 5)).toBe('5 days');
    expect(streakLabel(makeHabit({ type: 'quit' }), 3)).toBe('3 days clean');
    expect(
      streakLabel(makeHabit({ frequency: { kind: 'weekly', times: 2 } }), 2)
    ).toBe('2 weeks');
  });

  it('describes frequencies', () => {
    expect(describeFrequency({ kind: 'daily' })).toBe('Every day');
    expect(describeFrequency({ kind: 'weekly', times: 3 })).toBe('3× a week');
    expect(describeFrequency({ kind: 'weekdays', days: [1, 2, 3, 4, 5] })).toBe('Weekdays');
    expect(describeFrequency({ kind: 'weekdays', days: [0, 6] })).toBe('Weekends');
    expect(describeFrequency({ kind: 'weekdays', days: [5, 1] }, 1)).toBe('Mon, Fri');
  });
});
