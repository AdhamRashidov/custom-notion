import { CONTENT_FRAGMENT } from '@nova/shared';
import * as Y from 'yjs';
import { roomOf } from './use-page-room';

const elementsOf = (parent: Y.XmlFragment | Y.XmlElement): Y.XmlElement[] =>
  parent.toArray().filter((node) => node instanceof Y.XmlElement);

/** Blokning o'ramini (`blockContainer`) topadi; mazmuni uning birinchi bolasi. */
export function findBlock(
  parent: Y.XmlFragment | Y.XmlElement,
  blockId: string,
): Y.XmlElement | undefined {
  for (const node of elementsOf(parent)) {
    if (node.nodeName === 'blockContainer' && node.getAttribute('id') === blockId) return node;
    const inside = findBlock(node, blockId);
    if (inside) return inside;
  }
}

/**
 * Blokni muharrirsiz, to'g'ridan-to'g'ri umumiy hujjatda o'zgartiradi: odam sahifadan ketgan yoki
 * blokni ko'chirgan bo'lishi mumkin. Blok o'chirilgan yoki huquq olingan bo'lsa hech narsa qilmaydi.
 */
export function editBlock(
  pageId: string,
  blockId: string,
  edit: (block: Y.XmlElement) => void,
): Promise<void> {
  const room = roomOf(pageId);
  return new Promise((resolve) => {
    const attempt = () => {
      const { status, mode, doc } = room.getState();
      if (status === 'opening') return;
      stop();
      const block = findBlock(doc.getXmlFragment(CONTENT_FRAGMENT), blockId);
      if (status === 'open' && mode === 'edit' && block) doc.transact(() => edit(block));
      resolve();
    };
    const stop = room.subscribe(attempt);
    attempt();
  });
}
