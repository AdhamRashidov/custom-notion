import { useEffect, useEffectEvent } from 'react';

/** ⌘ (macOS) yoki Ctrl bilan birga bosiladigan tugma. */
export function useHotkey(key: string, handler: () => void) {
  const onMatch = useEffectEvent(handler);
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== key)
        return;
      e.preventDefault();
      onMatch();
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [key]);
}
