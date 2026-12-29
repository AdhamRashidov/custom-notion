import { useEffect, useState } from 'react';

const MAX_WAIT_MS = 60_000;

/**
 * Hozirgi vaqt; `until` kelganda komponent o'zi yangilanadi. Uxlab qolgan kompyuterda taymer kechikadi,
 * shuning uchun uzoq muddat bir daqiqalik bo'laklarda kutiladi.
 */
export function useNow(until: number | null): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (until === null || until <= now.getTime()) return;
    const wait = Math.min(Math.max(until - Date.now(), 0), MAX_WAIT_MS);
    const timer = window.setTimeout(() => setNow(new Date()), wait);
    return () => window.clearTimeout(timer);
  }, [until, now]);
  return now;
}

const nextMidnight = () => new Date().setHours(24, 0, 0, 0);

/** Yarim tunda o'zi yangilanadi. */
export function useToday(): Date {
  const [midnight, setMidnight] = useState(nextMidnight);
  const now = useNow(midnight);
  if (now.getTime() >= midnight) setMidnight(nextMidnight());
  return now;
}

/** Har daqiqada yangilanadi. */
export function useEveryMinute(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), MAX_WAIT_MS);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
