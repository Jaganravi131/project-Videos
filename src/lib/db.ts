import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Habit, HabitLog, JournalEntry, MediaRecord, Settings, Snapshot } from '../types';

export interface BackupRecord {
  id: number;
  createdAt: number;
  bytes: number;
  payload: string;
}

interface HabitlyDB extends DBSchema {
  habits: { key: string; value: Habit };
  logs: { key: string; value: HabitLog; indexes: { 'by-habit': string } };
  entries: { key: string; value: JournalEntry };
  media: { key: string; value: MediaRecord; indexes: { 'by-entry': string } };
  settings: { key: string; value: Settings };
  backups: { key: number; value: BackupRecord };
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  theme: 'system',
  homeView: 'streak',
  weekStartsOn: 1,
  onboardingDone: false,
  lastBackupAt: null,
};

const DB_NAME = 'habitly';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<HabitlyDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<HabitlyDB>> {
  if (!dbPromise) {
    dbPromise = openDB<HabitlyDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('habits')) {
          db.createObjectStore('habits', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('logs')) {
          db.createObjectStore('logs', { keyPath: 'id' }).createIndex('by-habit', 'habitId');
        }
        if (!db.objectStoreNames.contains('entries')) {
          db.createObjectStore('entries', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('media')) {
          db.createObjectStore('media', { keyPath: 'id' }).createIndex('by-entry', 'entryId');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('backups')) {
          db.createObjectStore('backups', { keyPath: 'id' });
        }
      },
    }).catch((err) => {
      dbPromise = null; // allow a retry on the next call
      throw err;
    });
  }
  return dbPromise;
}

export async function loadAll(): Promise<Snapshot> {
  const db = await getDB();
  const [habits, logs, entries, settings] = await Promise.all([
    db.getAll('habits'),
    db.getAll('logs'),
    db.getAll('entries'),
    db.get('settings', 'settings'),
  ]);
  return { habits, logs, entries, settings: settings ?? DEFAULT_SETTINGS };
}

export async function putHabit(habit: Habit): Promise<void> {
  const db = await getDB();
  await db.put('habits', habit);
}

export async function getAllHabits(): Promise<Habit[]> {
  const db = await getDB();
  return db.getAll('habits');
}

export async function getLog(id: string): Promise<HabitLog | undefined> {
  const db = await getDB();
  return db.get('logs', id);
}

/** Deletes a habit and its logs, and unlinks any journal entries. */
export async function deleteHabitCascade(id: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['habits', 'logs', 'entries'], 'readwrite');
  await tx.objectStore('habits').delete(id);
  for await (const cursor of tx.objectStore('logs').index('by-habit').iterate(id)) {
    await cursor.delete();
  }
  for await (const cursor of tx.objectStore('entries').iterate()) {
    if (cursor.value.habitId === id) {
      await cursor.update({ ...cursor.value, habitId: null });
    }
  }
  await tx.done;
}

export async function putLog(log: HabitLog): Promise<void> {
  const db = await getDB();
  await db.put('logs', log);
}

export async function deleteLog(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('logs', id);
}

export async function putEntryWithMedia(entry: JournalEntry, media: MediaRecord[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['entries', 'media'], 'readwrite');
  await tx.objectStore('entries').put(entry);
  for (const m of media) await tx.objectStore('media').put(m);
  await tx.done;
}

export async function updateEntryWithMedia(
  entry: JournalEntry,
  added: MediaRecord[],
  removedIds: string[]
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['entries', 'media'], 'readwrite');
  await tx.objectStore('entries').put(entry);
  for (const id of removedIds) await tx.objectStore('media').delete(id);
  for (const m of added) await tx.objectStore('media').put(m);
  await tx.done;
}

export async function deleteEntryCascade(id: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['entries', 'media'], 'readwrite');
  await tx.objectStore('entries').delete(id);
  for await (const cursor of tx.objectStore('media').index('by-entry').iterate(id)) {
    await cursor.delete();
  }
  await tx.done;
}

export async function getMedia(ids: string[]): Promise<MediaRecord[]> {
  if (ids.length === 0) return [];
  const db = await getDB();
  const rows = await Promise.all(ids.map((id) => db.get('media', id)));
  return rows.filter((r): r is MediaRecord => r !== undefined);
}

export async function getAllMedia(): Promise<MediaRecord[]> {
  const db = await getDB();
  return db.getAll('media');
}

export async function putSettings(settings: Settings): Promise<void> {
  const db = await getDB();
  await db.put('settings', settings);
}

export async function replaceAll(snapshot: Snapshot, media: MediaRecord[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['habits', 'logs', 'entries', 'media', 'settings'], 'readwrite');
  await Promise.all([
    tx.objectStore('habits').clear(),
    tx.objectStore('logs').clear(),
    tx.objectStore('entries').clear(),
    tx.objectStore('media').clear(),
  ]);
  for (const h of snapshot.habits) await tx.objectStore('habits').put(h);
  for (const l of snapshot.logs) await tx.objectStore('logs').put(l);
  for (const e of snapshot.entries) await tx.objectStore('entries').put(e);
  for (const m of media) await tx.objectStore('media').put(m);
  await tx.objectStore('settings').put(snapshot.settings);
  await tx.done;
}

/** Upserts by id. Settings are left as they are. */
export async function mergeAll(snapshot: Snapshot, media: MediaRecord[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['habits', 'logs', 'entries', 'media'], 'readwrite');
  for (const h of snapshot.habits) await tx.objectStore('habits').put(h);
  for (const l of snapshot.logs) await tx.objectStore('logs').put(l);
  for (const e of snapshot.entries) await tx.objectStore('entries').put(e);
  for (const m of media) await tx.objectStore('media').put(m);
  await tx.done;
}

export async function clearAll(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['habits', 'logs', 'entries', 'media', 'settings', 'backups'], 'readwrite');
  await Promise.all([
    tx.objectStore('habits').clear(),
    tx.objectStore('logs').clear(),
    tx.objectStore('entries').clear(),
    tx.objectStore('media').clear(),
    tx.objectStore('backups').clear(),
  ]);
  await tx.objectStore('settings').put(DEFAULT_SETTINGS);
  await tx.done;
}

export async function listBackups(): Promise<BackupRecord[]> {
  const db = await getDB();
  const rows = await db.getAll('backups');
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getBackup(id: number): Promise<BackupRecord | undefined> {
  const db = await getDB();
  return db.get('backups', id);
}

/** Stores a snapshot and prunes to the newest `keep`. */
export async function saveBackup(record: BackupRecord, keep: number): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('backups', 'readwrite');
  await tx.store.put(record);
  const all = await tx.store.getAll();
  const stale = all.sort((a, b) => b.createdAt - a.createdAt).slice(keep);
  for (const s of stale) await tx.store.delete(s.id);
  await tx.done;
}
