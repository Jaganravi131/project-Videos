import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Habit } from '../types';
import { daysMask, syncNativeReminders } from '../lib/reminders';

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h1',
    name: 'Read',
    emoji: '📖',
    color: 'violet',
    type: 'simple',
    target: 1,
    unit: '',
    frequency: { kind: 'daily' },
    timeOfDay: 'anytime',
    reminder: '21:30',
    notes: '',
    createdAt: '2026-01-01',
    archived: false,
    order: 0,
    ...overrides,
  };
}

afterEach(() => {
  delete window.AndroidBridge;
});

describe('reminders', () => {
  it('builds a weekday bit mask, bit 0 = Sunday', () => {
    expect(daysMask(makeHabit())).toBe(0);
    expect(daysMask(makeHabit({ frequency: { kind: 'weekdays', days: [1, 3, 5] } }))).toBe(0b0101010);
    expect(daysMask(makeHabit({ frequency: { kind: 'weekdays', days: [0, 6] } }))).toBe(0b1000001);
  });

  it('sends the complete reminder set to the Android shell', () => {
    const setReminders = vi.fn((_json: string) => 1);
    window.AndroidBridge = {
      setReminders,
      requestNotificationPermission: vi.fn(),
      hasNotificationPermission: () => true,
      setTheme: vi.fn(),
      toast: vi.fn(),
      shareFile: () => true,
    };

    syncNativeReminders([
      makeHabit(),
      makeHabit({ id: 'h2', name: 'Walk', reminder: '07:05', frequency: { kind: 'weekdays', days: [1, 2] } }),
      makeHabit({ id: 'h3', reminder: null }),
      makeHabit({ id: 'h4', archived: true }),
      makeHabit({ id: 'h5', reminder: 'not a time' }),
    ]);

    expect(setReminders).toHaveBeenCalledTimes(1);
    const items = JSON.parse(setReminders.mock.calls[0][0]);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ title: 'Read', hour: 21, minute: 30, daysMask: 0 });
    expect(items[1]).toMatchObject({ title: 'Walk', hour: 7, minute: 5, daysMask: 0b110 });
    expect(typeof items[0].id).toBe('number');
  });

  it('does nothing in the browser', () => {
    expect(() => syncNativeReminders([makeHabit()])).not.toThrow();
  });
});
