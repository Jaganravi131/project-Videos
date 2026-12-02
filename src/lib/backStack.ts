import { useEffect, useRef } from 'react';

/**
 * Overlays (dialogs, photo viewers) register here so the Android back button
 * closes the top one instead of leaving the page underneath. The Android shell
 * calls `window.habitlyHandleBack()` and only navigates back when it returns false.
 */
const stack: Array<{ current: () => void }> = [];

declare global {
  interface Window {
    habitlyHandleBack?: () => boolean;
  }
}

export function handleBack(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.current();
  return true;
}

if (typeof window !== 'undefined') window.habitlyHandleBack = handleBack;

/** While `active`, the back button calls `onBack` (the newest overlay wins). */
export function useBackHandler(active: boolean, onBack: () => void): void {
  const ref = useRef(onBack);
  ref.current = onBack;
  useEffect(() => {
    if (!active) return;
    const entry = { current: () => ref.current() };
    stack.push(entry);
    return () => {
      const i = stack.lastIndexOf(entry);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [active]);
}
