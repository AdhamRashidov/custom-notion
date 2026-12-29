import type { KeyboardEvent } from 'react';

/** ⌘D; kirill klaviaturasida ham ishlashi uchun tugmaning o'rniga qaraladi. */
export const isDuplicateKey = ({ metaKey, ctrlKey, shiftKey, altKey, code }: KeyboardEvent) =>
  (metaKey || ctrlKey) && !shiftKey && !altKey && code === 'KeyD';
