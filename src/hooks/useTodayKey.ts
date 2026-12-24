import { useEffect, useState } from 'react';
import { getTodayKey } from '../lib/dates';

/**
 * Keeps today's local YYYY-MM-DD date key fresh automatically if the PWA stays open overnight
 * or resumes from background on a phone.
 */
export function useTodayKey(): string {
  const [todayKey, setTodayKey] = useState<string>(() => getTodayKey());

  useEffect(() => {
    function syncDate() {
      const latest = getTodayKey();
      setTodayKey((prev) => (prev === latest ? prev : latest));
    }

    const intervalId = window.setInterval(syncDate, 60_000);
    window.addEventListener('focus', syncDate);
    document.addEventListener('visibilitychange', syncDate);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncDate);
      document.removeEventListener('visibilitychange', syncDate);
    };
  }, []);

  return todayKey;
}
