import { CONTENT_FRAGMENT, type PreviewBlock } from '@nova/shared';
import * as Y from 'yjs';

/** Eng katta kartaga ham shundan ortig'i sig'maydi. */
const MAX_BLOCKS = 12;
const MAX_TEXT = 200;
const GROUP = 'blockGroup';
const CONTAINER = 'blockContainer';

/** Sahifaning boshi: bo'sh bloklar tashlanadi. */
export function previewOf(state: Uint8Array): PreviewBlock[] {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  const blocks: PreviewBlock[] = [];
  // Navbat bilan: juda chuqur hujjatda ham stek to'lmaydi
  const rest: unknown[] = doc.getXmlFragment(CONTENT_FRAGMENT).toArray().reverse();
  while (rest.length > 0 && blocks.length < MAX_BLOCKS) {
    const node = rest.pop();
    if (!(node instanceof Y.XmlElement)) continue;
    if (node.nodeName === GROUP || node.nodeName === CONTAINER) {
      rest.push(...node.toArray().reverse());
      continue;
    }
    const block = toBlock(node);
    if (block.text || block.url) blocks.push(block);
  }
  return blocks;
}

function toBlock(node: Y.XmlElement): PreviewBlock {
  const { url, checked } = node.getAttributes() as { url?: unknown; checked?: unknown };
  return {
    type: node.nodeName,
    text: textOf(node),
    ...(node.nodeName === 'image' && typeof url === 'string' && url && { url }),
    ...(node.nodeName === 'checkListItem' && { checked: String(checked) === 'true' }),
  };
}

function textOf(element: Y.XmlElement): string {
  let text = '';
  const rest: unknown[] = element.toArray().reverse();
  while (rest.length > 0 && text.length < MAX_TEXT) {
    const node = rest.pop();
    if (node instanceof Y.XmlText) {
      for (const { insert } of node.toDelta() as { insert: unknown }[]) {
        if (typeof insert === 'string') text += insert;
      }
    } else if (node instanceof Y.XmlElement) {
      if (text) text += ' ';
      rest.push(...node.toArray().reverse());
    }
  }
  return text.trim().slice(0, MAX_TEXT);
}
