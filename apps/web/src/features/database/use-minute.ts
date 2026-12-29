import { useEffect, useState } from 'react';
import { toLocalMinute } from './dates';

/** Hozirgi mahalliy vaqt, "hozir" chizig'i uchun. */
export function useMinute(): string {
  const [now, setNow] = useState(() => toLocalMinute(new Date()));
  useEffect(() => {
    const timer = setInterval(() => setNow(toLocalMinute(new Date())), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
