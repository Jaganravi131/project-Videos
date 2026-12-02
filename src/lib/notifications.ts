import { bridge } from './native';

export type PermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function notificationPermission(): PermissionState {
  const b = bridge();
  if (b) {
    try {
      return b.hasNotificationPermission() ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission as PermissionState;
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  const b = bridge();
  if (b) {
    try {
      b.requestNotificationPermission();
    } catch {
      // The shell could not show the dialog; fall through to the current state.
    }
    return notificationPermission();
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    return result as PermissionState;
  } catch {
    return 'denied';
  }
}

/** Shows a notification if the platform allows it. Returns whether it was shown. */
export function showNotification(title: string, body: string): boolean {
  const b = bridge();
  if (b) {
    // On Android the alarm itself posts the notification; when the app is open
    // the shell only shows a toast.
    try {
      b.toast(title);
      return true;
    } catch {
      return false;
    }
  }
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  try {
    new Notification(title, { body, icon: './icon-192.png' });
    return true;
  } catch {
    return false;
  }
}
