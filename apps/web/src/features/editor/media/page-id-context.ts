import { createContext, useContext } from 'react';

/** Muharrir qaysi sahifaniki: blokka tushgan fayl shu sahifaga yuklanadi. */
export const PageIdContext = createContext<string | null>(null);

export function usePageId(): string {
  const pageId = useContext(PageIdContext);
  if (!pageId) throw new Error('PageIdContext topilmadi');
  return pageId;
}
