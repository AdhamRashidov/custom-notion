import { CONTENT_FRAGMENT, fileIdOf, filePath } from '@nova/shared';
import * as Y from 'yjs';

/**
 * Hujjatning mustaqil nusxasi: o'chirilgan matni ko'chmaydi, rasm va fayllari `files` (eski id → yangi
 * id) bo'yicha nusxa sahifaning o'zinikiga almashadi.
 */
export function copyContent(state: Uint8Array, files: Map<string, string>): Uint8Array {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  if (files.size > 0) doc.transact(() => relink(doc.getXmlFragment(CONTENT_FRAGMENT), files));
  return Y.encodeStateAsUpdate(doc);
}

function relink(parent: Y.XmlFragment | Y.XmlElement, files: Map<string, string>): void {
  for (const node of parent.toArray()) {
    if (!(node instanceof Y.XmlElement)) continue;
    const id = fileIdOf(node.getAttribute('url') ?? '');
    const copyId = id && files.get(id);
    if (copyId) node.setAttribute('url', filePath(copyId));
    relink(node, files);
  }
}
