import { useRef } from 'react';

/**
 * Menyudan tanlangan ish menyu yopilib bo'lgach bajariladi. Aks holda yopilayotgan menyu fokusni
 * o'z tugmasiga qaytarib, hozirgina ochilgan maydon yoki oynani yopib qo'yadi.
 */
export function useAfterClose() {
  const pending = useRef<(() => void) | null>(null);
  return {
    afterClose: (action: () => void) => {
      pending.current = action;
    },
    onCloseAutoFocus: (event: Event) => {
      if (!pending.current) return;
      event.preventDefault();
      pending.current();
      pending.current = null;
    },
  };
}
