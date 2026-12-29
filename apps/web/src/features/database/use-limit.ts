import { useState } from 'react';

/** Ro'yxat bo'lib-bo'lib chiqadi. `keep`: chegaradan pastda bo'lsa ham ko'rinadigani. */
export function useLimit<T>(items: T[], size: number, keep: (item: T) => boolean = () => false) {
  const [limit, setLimit] = useState(size);
  const shown = items.filter((item, index) => index < limit || keep(item));
  return {
    shown,
    rest: items.length - shown.length,
    loadMore: () => setLimit(limit + size),
  };
}
