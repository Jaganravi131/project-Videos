import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Download, HardDriveDownload, RotateCcw, Trash2, Upload } from 'lucide-react';
import { ConfirmDialog, Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import { exportBackup, parseBackup, saveAutoBackup, type BackupFile } from '../lib/backup';
import { getBackup, listBackups, type BackupRecord } from '../lib/db';
import { bridge, isNative } from '../lib/native';
import {
  notificationPermission,
  requestNotificationPermission,
  sendTestNotification,
  type PermissionState,
} from '../lib/notifications';
import { useStore } from '../lib/store';
import type { HomeView, ThemeMode } from '../types';
import { HabitIcon } from '../lib/icons';

const THEMES: Array<{ value: ThemeMode; label: string }> = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

const VIEWS: Array<{ value: HomeView; label: string }> = [
  { value: 'streak', label: 'Streak' },
  { value: 'list', label: 'List' },
];

const WEEKS: Array<{ value: 0 | 1; label: string }> = [
  { value: 1, label: 'Monday' },
  { value: 0, label: 'Sunday' },
];

/** Android only: whether battery optimisation is off for Habitly; null when unknown. */
function readBattery(): boolean | null {
  const b = bridge();
  if (!b || typeof b.isBatteryUnrestricted !== 'function') return null;
  try {
    return b.isBatteryUnrestricted();
  } catch {
    return null;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex rounded-xl bg-neutral-100 p-1 dark:bg-ink-700" role="group" aria-label={label}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={[
              'flex-1 rounded-lg px-3 py-2 text-sm font-medium transition',
              value === o.value
                ? 'bg-white text-neutral-900 shadow-sm dark:bg-ink-800 dark:text-neutral-100'
                : 'text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200',
            ].join(' ')}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { settings, updateSettings, importBackup, resetAll, habits, entries } = useStore();
  const { push } = useToast();

  const [permission, setPermission] = useState<PermissionState>(() => notificationPermission());
  const [battery, setBattery] = useState<boolean | null>(() => readBattery());
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [pendingImport, setPendingImport] = useState<BackupFile | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<BackupRecord | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement | null>(null);

  const refreshBackups = useCallback(async () => {
    try {
      setBackups(await listBackups());
    } catch {
      setBackups([]);
    }
  }, []);

  useEffect(() => {
    void refreshBackups();
  }, [refreshBackups]);

  // The Android shell answers the permission request with this event, and the
  // user may change settings in the system screens we open, so re-read on return.
  useEffect(() => {
    const handler = () => {
      setPermission(notificationPermission());
      setBattery(readBattery());
    };
    window.addEventListener('habitly:notification-permission', handler);
    window.addEventListener('habitly:resume', handler);
    return () => {
      window.removeEventListener('habitly:notification-permission', handler);
      window.removeEventListener('habitly:resume', handler);
    };
  }, []);

  const allowNotifications = async () => {
    setPermission(await requestNotificationPermission());
  };

  const testNotification = () => {
    const ok = sendTestNotification();
    setPermission(notificationPermission());
    push(ok ? 'Test notification sent' : 'Notifications are not allowed', ok ? 'success' : 'error');
  };

  const onExport = async () => {
    setBusy(true);
    try {
      await exportBackup();
      await updateSettings({ lastBackupAt: Date.now() });
      push('Backup exported', 'success');
    } catch {
      push('Could not export the backup', 'error');
    } finally {
      setBusy(false);
    }
  };

  const onSnapshot = async () => {
    setBusy(true);
    const record = await saveAutoBackup(3);
    setBusy(false);
    if (!record) {
      push('Could not create the snapshot', 'error');
      return;
    }
    await updateSettings({ lastBackupAt: record.createdAt });
    await refreshBackups();
    push('Snapshot saved on this device', 'success');
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setPendingImport(parseBackup(await file.text()));
    } catch (err) {
      push(err instanceof Error ? err.message : 'Could not read that file', 'error');
    }
  };

  const applyImport = async (mode: 'replace' | 'merge') => {
    if (!pendingImport) return;
    setBusy(true);
    try {
      await importBackup(pendingImport, mode);
      push(mode === 'replace' ? 'Backup restored' : 'Backup merged', 'success');
    } catch {
      push('Could not restore the backup', 'error');
    } finally {
      setBusy(false);
      setPendingImport(null);
    }
  };

  const restoreSnapshot = async () => {
    if (!restoreTarget) return;
    setBusy(true);
    try {
      const record = await getBackup(restoreTarget.id);
      if (!record) throw new Error('Snapshot not found');
      await importBackup(parseBackup(record.payload), 'replace');
      push('Snapshot restored', 'success');
    } catch {
      push('Could not restore that snapshot', 'error');
    } finally {
      setBusy(false);
      setRestoreTarget(null);
    }
  };

  const doReset = async () => {
    setConfirmReset(false);
    setBusy(true);
    await resetAll();
    await refreshBackups();
    setBusy(false);
    push('All data deleted', 'info');
  };

  const permissionLabel: Record<PermissionState, string> = {
    granted: 'Allowed',
    denied: 'Blocked',
    default: 'Not set',
    unsupported: 'Not supported in this browser',
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Appearance, reminders and backups.
        </p>
      </header>

      <section className="card space-y-4 p-5">
        <h2 className="text-sm font-semibold">Appearance</h2>
        <Segmented
          label="Theme"
          value={settings.theme}
          options={THEMES}
          onChange={(theme) => void updateSettings({ theme })}
        />
        <Segmented
          label="Home screen"
          value={settings.homeView}
          options={VIEWS}
          onChange={(homeView) => void updateSettings({ homeView })}
        />
        <Segmented
          label="Week starts on"
          value={settings.weekStartsOn}
          options={WEEKS}
          onChange={(weekStartsOn) => void updateSettings({ weekStartsOn })}
        />
      </section>

      <section className="card space-y-3 p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Reminders</h2>
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
              Status: {permissionLabel[permission]}
            </p>
          </div>
          <Bell className="h-5 w-5 text-neutral-400" aria-hidden="true" />
        </div>
        <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
          {isNative()
            ? 'Reminders are delivered by the Android alarm, even when the app is closed.'
            : 'In the browser, reminders appear while this tab is open. Install the app to your home screen for background notifications.'}
        </p>
        <div className="flex flex-wrap gap-2">
          {permission !== 'granted' && permission !== 'unsupported' && (
            <button type="button" className="btn-secondary" onClick={() => void allowNotifications()}>
              Allow notifications
            </button>
          )}
          {isNative() && permission === 'denied' && bridge()?.openNotificationSettings && (
            <button type="button" className="btn-secondary" onClick={() => bridge()?.openNotificationSettings?.()}>
              Open notification settings
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={testNotification}>
            Send a test
          </button>
        </div>
        {isNative() && battery === false && (
          <div className="rounded-xl bg-brand-400/15 p-3.5">
            <p className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
              Battery saving can delay or block reminders, especially on Xiaomi, Redmi, Oppo, Realme,
              Vivo, OnePlus and Samsung phones. Set Habitly to <strong>Unrestricted</strong> / “Don’t
              optimise” so reminders arrive on time.
            </p>
            <button
              type="button"
              className="btn-primary mt-2.5 py-2 text-xs"
              onClick={() => bridge()?.openBatterySettings?.()}
            >
              Open battery settings
            </button>
          </div>
        )}
      </section>

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="text-sm font-semibold">Backup</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
            There is no cloud account. Export a file to move your data to another device, or keep
            automatic snapshots on this one.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => void onExport()} disabled={busy}>
            <Download className="h-4 w-4" />
            Export backup
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void onFile(e)}
          />
          <button
            type="button"
            className="btn-secondary"
            onClick={() => fileInput.current?.click()}
            disabled={busy}
          >
            <Upload className="h-4 w-4" />
            Import backup
          </button>
          <button type="button" className="btn-secondary" onClick={() => void onSnapshot()} disabled={busy}>
            <HardDriveDownload className="h-4 w-4" />
            Snapshot now
          </button>
        </div>

        <p className="text-xs text-neutral-400">
          {settings.lastBackupAt
            ? `Last backup: ${new Date(settings.lastBackupAt).toLocaleString()}`
            : 'No backup yet.'}
        </p>

        {backups.length > 0 && (
          <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-100 dark:divide-neutral-800 dark:border-neutral-800">
            {backups.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {new Date(b.createdAt).toLocaleString()}
                  </p>
                  <p className="text-xs text-neutral-400">{formatBytes(b.bytes)}</p>
                </div>
                <button
                  type="button"
                  className="btn-ghost px-2.5 text-xs"
                  onClick={() => setRestoreTarget(b)}
                  disabled={busy}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {habits.some((h) => h.archived) && (
        <section className="card space-y-3 p-5">
          <h2 className="text-sm font-semibold">Archived habits</h2>
          <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-100 dark:divide-neutral-800 dark:border-neutral-800">
            {habits
              .filter((h) => h.archived)
              .map((h) => (
                <li key={h.id}>
                  <Link
                    to={`/habit/${h.id}`}
                    className="flex items-center gap-3 px-3.5 py-2.5 text-sm hover:bg-neutral-50 dark:hover:bg-ink-700"
                  >
                    <HabitIcon value={h.emoji} size={16} />
                    <span className="truncate font-medium">{h.name}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      )}

      <section className="card space-y-3 p-5">
        <h2 className="text-sm font-semibold">Data</h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          {habits.length} {habits.length === 1 ? 'habit' : 'habits'} and {entries.length}{' '}
          {entries.length === 1 ? 'journal entry' : 'journal entries'} stored on this device.
        </p>
        <button
          type="button"
          className="btn-secondary text-rose-600 dark:text-rose-400"
          onClick={() => setConfirmReset(true)}
          disabled={busy}
        >
          <Trash2 className="h-4 w-4" />
          Delete all data
        </button>
      </section>

      <section className="card p-5">
        <h2 className="text-sm font-semibold">About</h2>
        <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
          Habitly 1.0.0. Everything you track stays on this device; nothing is uploaded. Export a
          backup before switching phones or clearing your browser data.
        </p>
      </section>

      <Modal
        open={pendingImport !== null}
        onClose={() => setPendingImport(null)}
        title="Import backup"
        maxWidth="max-w-md"
      >
        {pendingImport && (
          <div className="space-y-4">
            <p className="text-sm text-neutral-600 dark:text-neutral-300">
              This file has {pendingImport.data.habits.length} habits,{' '}
              {pendingImport.data.logs.length} logs and {pendingImport.data.entries.length} journal
              entries.
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Replace deletes what is on this device first. Merge keeps both and overwrites items
              with the same id.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setPendingImport(null)}>
                Cancel
              </button>
              <button type="button" className="btn-secondary" onClick={() => void applyImport('merge')}>
                Merge
              </button>
              <button type="button" className="btn-danger" onClick={() => void applyImport('replace')}>
                Replace
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={restoreTarget !== null}
        title="Restore this snapshot?"
        message="Everything currently on this device is replaced with the snapshot."
        confirmLabel="Restore"
        onConfirm={() => void restoreSnapshot()}
        onCancel={() => setRestoreTarget(null)}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Delete all data?"
        message="All habits, history, journal entries and snapshots on this device are removed. Export a backup first if you might want them."
        confirmLabel="Delete everything"
        onConfirm={() => void doReset()}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}
