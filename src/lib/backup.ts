import type {
  ColorKey,
  Frequency,
  Habit,
  HabitLog,
  HabitType,
  JournalEntry,
  MediaRecord,
  Settings,
  Snapshot,
  TimeOfDay,
  Weekday,
} from '../types';
import { COLORS, DEFAULT_COLOR } from './colors';
import { DEFAULT_ICON } from './icons';
import { isValidKey, todayKey } from './date';
import * as db from './db';
import { bridge } from './native';

export const BACKUP_VERSION = 1;

export interface BackupMedia {
  id: string;
  entryId: string;
  kind: 'photo' | 'audio';
  mime: string;
  duration: number | null;
  base64: string;
}

export interface BackupFile {
  app: 'habitly';
  version: number;
  exportedAt: number;
  data: {
    habits: Habit[];
    logs: HabitLog[];
    entries: JournalEntry[];
    settings: Settings;
    media: BackupMedia[];
  };
}

export function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...Array.from(bytes.subarray(i, i + chunk)));
  }
  return btoa(binary);
}

export function fromBase64(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export async function createBackup(): Promise<BackupFile> {
  const snapshot = await db.loadAll();
  const media = await db.getAllMedia();
  return {
    app: 'habitly',
    version: BACKUP_VERSION,
    exportedAt: Date.now(),
    data: {
      habits: snapshot.habits,
      logs: snapshot.logs,
      entries: snapshot.entries,
      settings: snapshot.settings,
      media: media.map((m) => ({
        id: m.id,
        entryId: m.entryId,
        kind: m.kind,
        mime: m.mime,
        duration: m.duration,
        base64: toBase64(m.data),
      })),
    },
  };
}

// region validation

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null;
}

const HABIT_TYPES: HabitType[] = ['simple', 'count', 'quit'];
const TIMES_OF_DAY: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'anytime'];

function sanitizeFrequency(x: unknown): Frequency {
  if (!isRecord(x)) return { kind: 'daily' };
  if (x.kind === 'weekdays' && Array.isArray(x.days)) {
    const days = Array.from(
      new Set(
        x.days.filter(
          (d): d is Weekday => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6
        )
      )
    );
    return days.length ? { kind: 'weekdays', days } : { kind: 'daily' };
  }
  if (x.kind === 'weekly') {
    const times = Number(x.times);
    return {
      kind: 'weekly',
      times: Number.isFinite(times) ? Math.min(7, Math.max(1, Math.round(times))) : 3,
    };
  }
  return { kind: 'daily' };
}

function sanitizeHabit(x: unknown): Habit | null {
  if (!isRecord(x)) return null;
  if (typeof x.id !== 'string' || typeof x.name !== 'string' || !isValidKey(x.createdAt)) {
    return null;
  }
  const type = HABIT_TYPES.includes(x.type as HabitType) ? (x.type as HabitType) : 'simple';
  const target = Number(x.target);
  return {
    id: x.id,
    name: x.name.slice(0, 80),
    emoji: typeof x.emoji === 'string' && x.emoji ? x.emoji : DEFAULT_ICON,
    color: typeof x.color === 'string' && x.color in COLORS ? (x.color as ColorKey) : DEFAULT_COLOR,
    type,
    target: Number.isFinite(target) ? Math.max(1, Math.round(target)) : 1,
    unit: typeof x.unit === 'string' ? x.unit.slice(0, 24) : '',
    frequency: sanitizeFrequency(x.frequency),
    timeOfDay: TIMES_OF_DAY.includes(x.timeOfDay as TimeOfDay)
      ? (x.timeOfDay as TimeOfDay)
      : 'anytime',
    reminder: typeof x.reminder === 'string' && /^\d{2}:\d{2}$/.test(x.reminder) ? x.reminder : null,
    notes: typeof x.notes === 'string' ? x.notes : '',
    createdAt: x.createdAt,
    archived: x.archived === true,
    order: Number.isFinite(Number(x.order)) ? Number(x.order) : 0,
  };
}

function sanitizeLog(x: unknown): HabitLog | null {
  if (!isRecord(x)) return null;
  if (typeof x.id !== 'string' || typeof x.habitId !== 'string' || !isValidKey(x.date)) return null;
  const value = Number(x.value);
  return {
    id: x.id,
    habitId: x.habitId,
    date: x.date,
    value: Number.isFinite(value) ? Math.max(0, value) : 0,
    note: typeof x.note === 'string' ? x.note : '',
    updatedAt: Number.isFinite(Number(x.updatedAt)) ? Number(x.updatedAt) : 0,
  };
}

function sanitizeEntry(x: unknown): JournalEntry | null {
  if (!isRecord(x)) return null;
  if (typeof x.id !== 'string' || !isValidKey(x.date) || typeof x.text !== 'string') return null;
  return {
    id: x.id,
    date: x.date,
    time: typeof x.time === 'string' && /^\d{2}:\d{2}$/.test(x.time) ? x.time : '12:00',
    habitId: typeof x.habitId === 'string' ? x.habitId : null,
    text: x.text,
    mediaIds: Array.isArray(x.mediaIds) ? x.mediaIds.filter((m): m is string => typeof m === 'string') : [],
    createdAt: Number.isFinite(Number(x.createdAt)) ? Number(x.createdAt) : 0,
    updatedAt: Number.isFinite(Number(x.updatedAt)) ? Number(x.updatedAt) : 0,
  };
}

function sanitizeMedia(x: unknown): BackupMedia | null {
  if (!isRecord(x)) return null;
  if (typeof x.id !== 'string' || typeof x.entryId !== 'string' || typeof x.base64 !== 'string') {
    return null;
  }
  if (x.kind !== 'photo' && x.kind !== 'audio') return null;
  return {
    id: x.id,
    entryId: x.entryId,
    kind: x.kind,
    mime: typeof x.mime === 'string' ? x.mime : 'application/octet-stream',
    duration: Number.isFinite(Number(x.duration)) ? Number(x.duration) : null,
    base64: x.base64,
  };
}

function sanitizeSettings(x: unknown): Settings {
  if (!isRecord(x)) return db.DEFAULT_SETTINGS;
  const theme = x.theme === 'light' || x.theme === 'dark' || x.theme === 'system' ? x.theme : 'system';
  const homeView = x.homeView === 'list' ? 'list' : 'streak';
  const weekStartsOn = x.weekStartsOn === 0 ? 0 : 1;
  return {
    id: 'settings',
    theme,
    homeView,
    weekStartsOn,
    onboardingDone: x.onboardingDone === true,
    lastBackupAt: Number.isFinite(Number(x.lastBackupAt)) ? Number(x.lastBackupAt) : null,
  };
}

/** Parses and validates backup JSON. Throws if it is not a Habitly backup. */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!isRecord(raw) || raw.app !== 'habitly' || !isRecord(raw.data)) {
    throw new Error('That file is not a Habitly backup.');
  }
  const d = raw.data;
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const clean = <T,>(items: unknown[], fn: (x: unknown) => T | null): T[] =>
    items.map(fn).filter((v): v is T => v !== null);

  return {
    app: 'habitly',
    version: Number.isFinite(Number(raw.version)) ? Number(raw.version) : BACKUP_VERSION,
    exportedAt: Number.isFinite(Number(raw.exportedAt)) ? Number(raw.exportedAt) : 0,
    data: {
      habits: clean(list(d.habits), sanitizeHabit),
      logs: clean(list(d.logs), sanitizeLog),
      entries: clean(list(d.entries), sanitizeEntry),
      settings: sanitizeSettings(d.settings),
      media: clean(list(d.media), sanitizeMedia),
    },
  };
}

// endregion

export async function applyBackup(file: BackupFile, mode: 'replace' | 'merge'): Promise<void> {
  const media: MediaRecord[] = file.data.media.map((m) => ({
    id: m.id,
    entryId: m.entryId,
    kind: m.kind,
    mime: m.mime,
    duration: m.duration,
    data: fromBase64(m.base64),
  }));
  const snapshot: Snapshot = {
    habits: file.data.habits,
    logs: file.data.logs,
    entries: file.data.entries,
    settings: file.data.settings,
  };
  if (mode === 'replace') await db.replaceAll(snapshot, media);
  else await db.mergeAll(snapshot, media);
}

/** Writes a local snapshot and prunes older ones. */
export async function saveAutoBackup(keep: number): Promise<db.BackupRecord | null> {
  try {
    const file = await createBackup();
    const payload = JSON.stringify(file);
    const record: db.BackupRecord = {
      id: Date.now(),
      createdAt: file.exportedAt,
      bytes: payload.length,
      payload,
    };
    await db.saveBackup(record, keep);
    return record;
  } catch {
    return null;
  }
}

function triggerDownload(name: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Saves the backup as a file: a download in the browser, the share sheet on Android. */
export async function exportBackup(): Promise<void> {
  const file = await createBackup();
  const text = JSON.stringify(file);
  const name = `habitly-backup-${todayKey()}.json`;

  const b = bridge();
  if (b) {
    const encoded = toBase64(new TextEncoder().encode(text).buffer as ArrayBuffer);
    b.shareFile(name, 'application/json', encoded);
    return;
  }
  triggerDownload(name, text);
}
