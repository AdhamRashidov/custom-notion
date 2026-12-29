import { CONTENT_FRAGMENT, insertNear } from '@nova/shared';
import { useEffect } from 'react';
import * as Y from 'yjs';

type Typed = Parameters<typeof insertNear>[1];

/** Har blokning matni. */
function textsOf(doc: Y.Doc): Map<string, Y.XmlText> {
  const texts = new Map<string, Y.XmlText>();
  const walk = (parent: Y.XmlElement | Y.XmlFragment) => {
    for (const node of parent.toArray()) {
      if (!(node instanceof Y.XmlElement)) continue;
      const id = node.getAttribute('id');
      const content = id && node.length > 0 ? node.get(0) : null;
      const text = content instanceof Y.XmlElement && content.length > 0 ? content.get(0) : null;
      if (id && text instanceof Y.XmlText) texts.set(id, text);
      walk(node);
    }
  };
  walk(doc.getXmlFragment(CONTENT_FRAGMENT));
  return texts;
}

/** Matndagi boshqalar yozgan bo'laklar. */
function typedByOthers(text: Y.XmlText, me: number): Typed[] {
  const items: Y.Item[] = [];
  for (let item = text._start; item; item = item.right) if (!item.deleted) items.push(item);
  const strings = items.map(({ content }) =>
    content instanceof Y.ContentString ? content.str : '',
  );
  return items.flatMap(({ id }, i) =>
    id.client === me || !strings[i]
      ? []
      : [
          {
            left: strings.slice(0, i).join(''),
            right: strings.slice(i + 1).join(''),
            inserted: strings[i],
          },
        ],
  );
}

/**
 * Blokni ko'chirishni bekor qilish uning nusxasini o'chirib, eskisini tiklaydi. Orada boshqa odam nusxaga
 * yozgan bo'lsa, matni birga o'chib ketardi: u tiklangan blokka qaytariladi.
 */
export function useKeepOthersText(doc: Y.Doc) {
  useEffect(() => {
    let before = new Map<string, { text: Y.XmlText; typed: Typed[] }>();
    const isUndo = ({ origin }: Y.Transaction) => origin instanceof Y.UndoManager;
    const remember = (transaction: Y.Transaction) => {
      if (!isUndo(transaction)) return;
      for (const [id, text] of textsOf(doc)) {
        // Nusxani o'zimiz yaratgan bo'lsak, undagi begona harflar undan keyin yozilgan
        if (text._item?.id.client !== doc.clientID) continue;
        const typed = typedByOthers(text, doc.clientID);
        if (typed.length > 0) before.set(id, { text, typed });
      }
    };
    const restore = (transaction: Y.Transaction) => {
      if (!isUndo(transaction) || before.size === 0) return;
      const texts = textsOf(doc);
      const lost = [...before].filter(([id, { text }]) => texts.has(id) && texts.get(id) !== text);
      before = new Map();
      if (lost.length === 0) return;
      doc.transact(() => {
        for (const [id, { typed }] of lost) {
          for (const each of typed) insertNear(texts.get(id)!, each);
        }
      });
    };
    doc.on('beforeTransaction', remember);
    doc.on('afterTransaction', restore);
    return () => {
      doc.off('beforeTransaction', remember);
      doc.off('afterTransaction', restore);
    };
  }, [doc]);
}
