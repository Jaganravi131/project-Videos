import { useEffect } from 'react';
import type { ThemeMode } from '../types';
import { bridge } from './native';

/** Applies the light/dark class and tells the Android shell which bars to use. */
export function useThemeEffect(mode: ThemeMode): void {
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const dark = mode === 'dark' || (mode === 'system' && query.matches);
      document.documentElement.classList.toggle('dark', dark);

      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', dark ? '#000000' : '#F5F5F5');

      const b = bridge();
      if (b) {
        try {
          b.setTheme(dark);
        } catch {
          // The shell does not care; the page theme is already applied.
        }
      }
    };

    apply();
    if (mode !== 'system') return;

    const listener = () => apply();
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', listener);
      return () => query.removeEventListener('change', listener);
    }
    query.addListener(listener);
    return () => query.removeListener(listener);
  }, [mode]);
}
