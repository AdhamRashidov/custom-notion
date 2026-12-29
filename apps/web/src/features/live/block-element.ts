/** Muharrir o'ramining belgisi: bir sahifada ikki muharrir (yonida ochilgan qator) bo'lishi mumkin. */
export const EDITOR_ATTRIBUTE = 'data-page-editor';

const BLOCK = '.bn-block-outer';

export const blockIdOf = (node: EventTarget | null): string | null =>
  (node instanceof Element && node.closest(BLOCK)?.getAttribute('data-id')) || null;

export function blockElement(pageId: string, blockId: string): Element | null {
  const editor = document.querySelector(`[${EDITOR_ATTRIBUTE}="${CSS.escape(pageId)}"]`);
  return editor?.querySelector(`${BLOCK}[data-id="${CSS.escape(blockId)}"]`) ?? null;
}
