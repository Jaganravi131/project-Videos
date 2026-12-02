/** The object the Android shell injects as `window.AndroidBridge`. */
export interface AndroidBridge {
  /** JSON array of `{id, title, hour, minute, daysMask}`; replaces all reminders. */
  setReminders(json: string): number;
  requestNotificationPermission(): void;
  hasNotificationPermission(): boolean;
  setTheme(dark: boolean): void;
  toast(message: string): void;
  shareFile(fileName: string, mime: string, base64: string): boolean;
  /** Ticks made with "Mark as done" on a notification: JSON `[{habitId, date}]`. Clears the queue. */
  takePendingActions?(): string;
  /** Posts a real test notification; false if notifications are blocked. */
  testNotification?(): boolean;
  canScheduleExactAlarms?(): boolean;
  isBatteryUnrestricted?(): boolean;
  openNotificationSettings?(): void;
  openBatterySettings?(): void;
}

declare global {
  interface Window {
    AndroidBridge?: AndroidBridge;
  }
}

export function bridge(): AndroidBridge | null {
  if (typeof window === 'undefined') return null;
  return window.AndroidBridge ?? null;
}

export function isNative(): boolean {
  return bridge() !== null;
}
