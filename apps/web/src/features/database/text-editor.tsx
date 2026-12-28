'use client';

import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useCommitOnLeave } from '@/hooks/use-commit-on-leave';

type Props = {
  label: string;
  initial: string;
  maxLength: number;
  inputMode?: 'text' | 'decimal' | 'url' | 'email' | 'tel';
  onSave: (text: string) => void;
  onClose: () => void;
};

/** Enter yoki tashqariga bosish saqlaydi, Escape bekor qiladi, Shift+Enter yangi qator ochadi. */
export function TextEditor({ label, initial, maxLength, inputMode, onSave, onClose }: Props) {
  const [text, setText] = useState(initial);
  const saved = useRef(initial);
  const cancelled = useRef(false);

  useCommitOnLeave(() => {
    if (cancelled.current || text === saved.current) return;
    saved.current = text;
    onSave(text);
  });
  // Popover Escape'ni `document` da ushlaydi va maydonni yopadi: undan oldin bilish uchun `window`
  useEffect(() => {
    const cancel = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') cancelled.current = true;
    };
    window.addEventListener('keydown', cancel, { capture: true });
    return () => window.removeEventListener('keydown', cancel, { capture: true });
  }, []);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    onClose();
  };

  return (
    <textarea
      autoFocus
      aria-label={label}
      rows={1}
      inputMode={inputMode}
      maxLength={maxLength}
      value={text}
      className="field-sizing-content max-h-60 w-full resize-none bg-transparent px-2 py-2 text-sm outline-none"
      onFocus={(event) => event.target.setSelectionRange(text.length, text.length)}
      onChange={(event) => setText(event.target.value)}
      onKeyDown={onKeyDown}
    />
  );
}
