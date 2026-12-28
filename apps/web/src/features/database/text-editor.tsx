'use client';

import type { KeyboardEvent } from 'react';
import { useDraft } from '@/hooks/use-draft';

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
  const { text, setText } = useDraft(initial, onSave);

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
