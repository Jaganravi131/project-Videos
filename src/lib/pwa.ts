import { bridge } from './native';

/**
 * Registers the offline service worker for the web version.
 * Skipped inside the Android shell, where assets are already local and
 * requests are served by the app itself.
 */
export function registerServiceWorker(): void {
  if (import.meta.env.DEV || bridge()) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  const secure =
    location.protocol === 'https:' ||
    location.hostname === 'localhost' ||
    location.hostname === '127.0.0.1';
  if (!secure) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
