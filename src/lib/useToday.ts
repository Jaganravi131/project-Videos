import { useEffect, useState } from 'react';
import { todayKey } from './date';

/** Today's date key, refreshed when the app stays open past midnight. */
export function useTodayKey(): string {
  const [key, setKey] = useState(todayKey());

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = todayKey();
      setKey((prev) => (prev === next ? prev : next));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  return key;
}
