import { beforeEach, describe, expect, it } from 'vitest';
import type { Habit, HabitLog, JournalEntry, MediaRecord } from '../types';
import { applyBackup, createBackup, fromBase64, parseBackup, toBase64 } from '../lib/backup';
import * as db from '../lib/db';

const habit: Habit = {
  id: 'h1',
  name: 'Read',
  emoji: '📖',
  color: 'violet',
  type: 'simple',
  target: 1,
  unit: '',
  frequency: { kind: 'daily' },
  timeOfDay: 'evening',
  reminder: '21:00',
  notes: 'ten pages',
  createdAt: '2026-11-20',
  archived: false,
  order: 0,
};

const log: HabitLog = {
  id: 'h1:2026-12-01',
  habitId: 'h1',
  date: '2026-12-01',
  value: 1,
  note: '',
  updatedAt: 1,
};

const entry: JournalEntry = {
  id: 'e1',
  date: '2026-12-01',
  time: '20:15',
  habitId: 'h1',
  text: 'Finished the chapter.',
  mediaIds: ['m1'],
  createdAt: 1,
  updatedAt: 1,
};

const media: MediaRecord = {
  id: 'm1',
  entryId: 'e1',
  kind: 'photo',
  mime: 'image/jpeg',
  data: new Uint8Array([1, 2, 3, 250, 255]).buffer,
  duration: null,
};

beforeEach(async () => {
  await db.clearAll();
});

describe('backup', () => {
  it('round-trips binary data through base64', () => {
    const bytes = new Uint8Array([0, 1, 2, 127, 128, 250, 255]);
    const out = new Uint8Array(fromBase64(toBase64(bytes.buffer)));
    expect(Array.from(out)).toEqual(Array.from(bytes));
  });

  it('exports everything and restores it', async () => {
    await db.putHabit(habit);
    await db.putLog(log);
    await db.putEntryWithMedia(entry, [media]);

    const file = await createBackup();
    const parsed = parseBackup(JSON.stringify(file));

    await db.clearAll();
    expect(await db.getAllHabits()).toHaveLength(0);

    await applyBackup(parsed, 'replace');

    const snapshot = await db.loadAll();
    expect(snapshot.habits).toHaveLength(1);
    expect(snapshot.habits[0]).toEqual(habit);
    expect(snapshot.logs).toEqual([log]);
    expect(snapshot.entries).toEqual([entry]);

    const restored = await db.getMedia(['m1']);
    expect(Array.from(new Uint8Array(restored[0].data))).toEqual([1, 2, 3, 250, 255]);
  });

  it('merges without deleting what is already there', async () => {
    await db.putHabit(habit);
    const file = parseBackup(
      JSON.stringify({
        app: 'habitly',
        version: 1,
        exportedAt: 0,
        data: {
          habits: [{ ...habit, id: 'h2', name: 'Walk' }],
          logs: [],
          entries: [],
          media: [],
          settings: {},
        },
      })
    );

    await applyBackup(file, 'merge');
    const names = (await db.getAllHabits()).map((h) => h.name).sort();
    expect(names).toEqual(['Read', 'Walk']);
  });

  it('rejects files that are not backups', () => {
    expect(() => parseBackup('not json')).toThrow();
    expect(() => parseBackup('{}')).toThrow();
    expect(() => parseBackup(JSON.stringify({ app: 'something-else', data: {} }))).toThrow();
  });

  it('drops malformed records and fills in defaults', () => {
    const file = parseBackup(
      JSON.stringify({
        app: 'habitly',
        version: 1,
        exportedAt: 0,
        data: {
          habits: [
            { id: 'a', name: 'Fine', createdAt: '2026-12-01' },
            { id: 'b' },
            { id: 'c', name: 'Bad date', createdAt: '2026-02-30' },
          ],
          logs: [{ id: 'l1', habitId: 'a', date: '2026-12-01', value: 1 }, { id: 'l2' }],
          entries: 'nope',
          media: [],
        },
      })
    );
    expect(file.data.habits).toHaveLength(1);
    expect(file.data.habits[0]).toMatchObject({
      id: 'a',
      emoji: '✅',
      color: 'violet',
      type: 'simple',
      frequency: { kind: 'daily' },
    });
    expect(file.data.logs).toHaveLength(1);
    expect(file.data.entries).toEqual([]);
    expect(file.data.settings.theme).toBe('system');
  });
});
