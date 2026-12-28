import { useEffect, useEffectEvent } from 'react';

/** Yo'lda saqlanmagan o'zgarish bo'lsa, brauzer oynani yopishdan oldin so'raydi. */
export function useUnsavedWarning(hasUnsaved: () => boolean) {
  const onBeforeUnload = useEffectEvent((event: BeforeUnloadEvent) => {
    if (hasUnsaved()) event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: BeforeUnloadEvent) => onBeforeUnload(event);
    window.addEventListener('beforeunload', listener);
    return () => window.removeEventListener('beforeunload', listener);
  }, []);
}
