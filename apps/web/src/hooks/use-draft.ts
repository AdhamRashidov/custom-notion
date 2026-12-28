import { useEffect, useEffectEvent, useRef, useState } from 'react';

/**
 * Maydonda yozilayotgan matn. `save` chaqirilganda, maydon yoki brauzer sahifasi yopilganda
 * saqlanadi; Escape bekor qiladi. Bir xil matn ikki marta yuborilmaydi.
 */
export function useDraft(initial: string, onSave: (text: string) => void) {
  const [text, setText] = useState(initial);
  const saved = useRef(initial);
  const discarded = useRef(false);

  const save = () => {
    if (discarded.current || text === saved.current) return;
    saved.current = text;
    onSave(text);
  };
  const discard = () => {
    discarded.current = true;
  };

  const saveOnLeave = useEffectEvent(save);
  useEffect(() => {
    const leave = () => saveOnLeave();
    const cancel = (event: KeyboardEvent) => {
      // IME paytidagi Escape faqat tarkibni bekor qiladi, maydonni emas
      if (event.key === 'Escape' && !event.isComposing) discarded.current = true;
    };
    window.addEventListener('pagehide', leave);
    // Popover Escape'ni `document` da ushlab maydonni yopadi: undan oldin bilish uchun `window`
    window.addEventListener('keydown', cancel, { capture: true });
    return () => {
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('keydown', cancel, { capture: true });
      leave();
    };
  }, []);

  return {
    text,
    setText: (next: string) => {
      discarded.current = false;
      setText(next);
    },
    save,
    discard,
  };
}
