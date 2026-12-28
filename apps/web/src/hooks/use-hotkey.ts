import { useEffect, useEffectEvent } from 'react';

const KEY_CODES = { k: 'KeyK', '\\': 'Backslash' } as const;
type Hotkey = keyof typeof KEY_CODES;

/** Kirill kabi klaviaturada `e.key` boshqa harf beradi, shuning uchun tugmaning o'rniga qaraladi. */
const matches = (e: KeyboardEvent, key: Hotkey) =>
  e.key.toLowerCase() === key || (e.key.charCodeAt(0) > 127 && e.code === KEY_CODES[key]);

/** ⌘ (macOS) yoki Ctrl bilan birga bosiladigan tugma. */
export function useHotkey(key: Hotkey, handler: () => void) {
  const onMatch = useEffectEvent(handler);
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || !matches(e, key)) return;
      e.preventDefault();
      onMatch();
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [key]);
}
