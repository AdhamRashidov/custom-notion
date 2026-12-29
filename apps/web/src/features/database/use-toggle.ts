import { useEffect, useRef } from 'react';

/** Ko'p tanlovda birini qo'shadi yoki oladi. Ekran yangilanmasdan bosilgani ham oldingisini yo'qotmaydi. */
export function useToggle(chosen: string[], onChange: (ids: string[]) => void) {
  const unseen = useRef<string[] | null>(null);
  const shown = chosen.join();
  useEffect(() => {
    unseen.current = null;
  }, [shown]);
  return (id: string) => {
    const ids = unseen.current ?? chosen;
    unseen.current = ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id];
    onChange(unseen.current);
  };
}
