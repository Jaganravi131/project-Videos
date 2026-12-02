import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Habit, HabitLog } from '../types';
import type { AndroidBridge } from '../lib/native';
import {
  buildNativeReminders,
  daysMask,
  skipUntil,
  startWebReminders,
  syncNativeReminders,
  takePendingActions,
} from '../lib/reminders';
import type { LogMap } from '../lib/streaks';

const TODAY = '2026-12-02'; // Wednesday

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h1',
    name: 'Read',
    emoji: 'icon:book',
    color: 'orange',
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

function logs(entries: Array<[string, string, number]>): LogMap {
  const map: LogMap = new Map();
  for (const [habitId, date, value] of entries) {
    const log: HabitLog = { id: `${habitId}:${date}`, habitId, date, value, note: '', updatedAt: 0 };
    map.set(log.id, log);
  }
  return map;
}

function mockBridge(extra: Partial<AndroidBridge> = {}): AndroidBridge {
  return {
    setReminders: vi.fn((_json: string) => 1),
    requestNotificationPermission: vi.fn(),
    hasNotificationPermission: () => true,
    setTheme: vi.fn(),
    toast: vi.fn(),
    shareFile: () => true,
    ...extra,
  };
}

afterEach(() => {
  delete window.AndroidBridge;
  vi.useRealTimers();
  localStorage.clear();
});

describe('daysMask', () => {
  it('builds a weekday bit mask, bit 0 = Sunday', () => {
    expect(daysMask(makeHabit())).toBe(0);
    expect(daysMask(makeHabit({ frequency: { kind: 'weekdays', days: [1, 3, 5] } }))).toBe(0b0101010);
    expect(daysMask(makeHabit({ frequency: { kind: 'weekdays', days: [0, 6] } }))).toBe(0b1000001);
  });
});

describe('skipUntil', () => {
  it('silences a habit that is already done today', () => {
    expect(skipUntil(makeHabit(), new Map(), TODAY)).toBe('');
    expect(skipUntil(makeHabit(), logs([['h1', TODAY, 1]]), TODAY)).toBe(TODAY);
  });

  it('keeps reminding a count habit until the target is reached', () => {
    const habit = makeHabit({ type: 'count', target: 8 });
    expect(skipUntil(habit, logs([['h1', TODAY, 5]]), TODAY)).toBe('');
    expect(skipUntil(habit, logs([['h1', TODAY, 8]]), TODAY)).toBe(TODAY);
  });

  it('silences a weekly habit for the rest of the week once the target is met', () => {
    const habit = makeHabit({ frequency: { kind: 'weekly', times: 2 } });
    // Mon 30 Nov and Tue 1 Dec done; the week ends Sun 6 Dec.
    expect(skipUntil(habit, logs([['h1', '2026-11-30', 1]]), TODAY)).toBe('');
    expect(skipUntil(habit, logs([['h1', '2026-11-30', 1], ['h1', '2026-12-01', 1]]), TODAY)).toBe('2026-12-06');
  });

  it('never silences a quit habit', () => {
    expect(skipUntil(makeHabit({ type: 'quit' }), new Map(), TODAY)).toBe('');
  });
});

describe('syncNativeReminders', () => {
  it('sends every active reminder with its habit id, kind and progress', () => {
    const bridge = mockBridge();
    window.AndroidBridge = bridge;

    syncNativeReminders(
      [
        makeHabit(),
        makeHabit({ id: 'h2', name: 'Walk', reminder: '07:05', frequency: { kind: 'weekdays', days: [1, 2] } }),
        makeHabit({ id: 'h3', reminder: null }),
        makeHabit({ id: 'h4', archived: true }),
        makeHabit({ id: 'h5', reminder: 'not a time' }),
        makeHabit({ id: 'h6', name: 'No sugar', type: 'quit', reminder: '12:00' }),
      ],
      logs([['h1', TODAY, 1]]),
      TODAY
    );

    const setReminders = bridge.setReminders as ReturnType<typeof vi.fn>;
    expect(setReminders).toHaveBeenCalledTimes(1);
    const items = JSON.parse(setReminders.mock.calls[0][0] as string);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({ habitId: 'h1', title: 'Read', kind: 'simple', hour: 21, minute: 30, daysMask: 0, skipUntil: TODAY });
    expect(items[1]).toMatchObject({ habitId: 'h2', title: 'Walk', hour: 7, minute: 5, daysMask: 0b110, skipUntil: '' });
    expect(items[2]).toMatchObject({ habitId: 'h6', kind: 'quit', skipUntil: '' });
    expect(typeof items[0].id).toBe('number');
    expect(items[0].id).not.toBe(items[1].id);
  });

  it('gives each habit a stable alarm id', () => {
    const a = buildNativeReminders([makeHabit()], new Map(), TODAY);
    const b = buildNativeReminders([makeHabit({ name: 'Renamed', reminder: '06:00' })], new Map(), TODAY);
    expect(a[0].id).toBe(b[0].id);
  });

  it('does nothing in the browser', () => {
    expect(() => syncNativeReminders([makeHabit()])).not.toThrow();
  });
});

describe('takePendingActions', () => {
  it('reads valid ticks made from notifications', () => {
    window.AndroidBridge = mockBridge({
      takePendingActions: () =>
        JSON.stringify([{ habitId: 'h1', date: TODAY }, { habitId: 3 }, null, { date: TODAY }]),
    });
    expect(takePendingActions()).toEqual([{ habitId: 'h1', date: TODAY }]);
  });

  it('copes with a missing method or bad JSON', () => {
    expect(takePendingActions()).toEqual([]);
    window.AndroidBridge = mockBridge();
    expect(takePendingActions()).toEqual([]);
    window.AndroidBridge = mockBridge({ takePendingActions: () => 'oops' });
    expect(takePendingActions()).toEqual([]);
  });
});

describe('startWebReminders', () => {
  let notifications: Array<{ title: string }>;

  beforeEach(() => {
    notifications = [];
    class FakeNotification {
      static permission = 'granted';
      constructor(title: string) {
        notifications.push({ title });
      }
    }
    vi.stubGlobal('Notification', FakeNotification);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function at(time: string) {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`${TODAY}T${time}:00`));
  }

  it('fires once at the reminder time', () => {
    at('21:30');
    const onFire = vi.fn();
    const stop = startWebReminders(() => ({ habits: [makeHabit()], logs: new Map() }), onFire);
    vi.advanceTimersByTime(60_000);
    stop();
    expect(onFire).toHaveBeenCalledTimes(1);
    expect(notifications).toEqual([{ title: 'Time for Read' }]);
  });

  it('catches up when the tab was throttled past the minute', () => {
    at('21:52');
    const onFire = vi.fn();
    startWebReminders(() => ({ habits: [makeHabit()], logs: new Map() }), onFire)();
    expect(onFire).toHaveBeenCalledTimes(1);
  });

  it('does not fire long after the time, before it, or when already done', () => {
    const onFire = vi.fn();
    at('23:00');
    startWebReminders(() => ({ habits: [makeHabit()], logs: new Map() }), onFire)();
    at('21:00');
    startWebReminders(() => ({ habits: [makeHabit()], logs: new Map() }), onFire)();
    at('21:30');
    startWebReminders(() => ({ habits: [makeHabit()], logs: logs([['h1', TODAY, 1]]) }), onFire)();
    expect(onFire).not.toHaveBeenCalled();
  });

  it('encourages quit habits instead of asking to tick them', () => {
    at('12:00');
    startWebReminders(
      () => ({ habits: [makeHabit({ name: 'No sugar', type: 'quit', reminder: '12:00' })], logs: new Map() }),
      vi.fn()
    )();
    expect(notifications).toEqual([{ title: 'Stay on track: No sugar' }]);
  });
});
