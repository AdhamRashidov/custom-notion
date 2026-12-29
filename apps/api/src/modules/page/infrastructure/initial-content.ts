import { CONTENT_FRAGMENT } from '@nova/shared';
import * as Y from 'yjs';
import type { LegacyBlock } from '../../../shared/infrastructure/database/schema.js';

/** Boshlang'ich hujjatni "yozgan" mijoz. Doim bir xil: qayta o'girilsa ham bloklar ikkilanmaydi. */
const SEED_CLIENT_ID = 1;
/** Bo'sh sahifada ham bitta umumiy blok bor: ikki odam bir vaqtda yoza boshlasa, matnlari birlashadi. */
const EMPTY: LegacyBlock[] = [{ id: 'first', type: 'paragraph' }];

async function convert(blocks: LegacyBlock[]): Promise<Uint8Array> {
  // Og'ir kutubxona faqat eski yoki yangi sahifa ochilganda yuklanadi
  const [{ BlockNoteEditor }, { blocksToYXmlFragment }, { editorSchema }] = await Promise.all([
    import('@blocknote/core'),
    import('@blocknote/core/yjs'),
    import('@nova/shared/editor-schema'),
  ]);
  const doc = new Y.Doc();
  doc.clientID = SEED_CLIENT_ID;
  const editor = BlockNoteEditor.create({ schema: editorSchema });
  // Bloklarni shu sxemadagi muharrirning o'zi yozgan
  blocksToYXmlFragment(editor, blocks as never, doc.getXmlFragment(CONTENT_FRAGMENT));
  return Y.encodeStateAsUpdate(doc);
}

let empty: Promise<Uint8Array> | undefined;

export function initialContent(blocks: LegacyBlock[] | null | undefined): Promise<Uint8Array> {
  if (blocks?.length) return convert(blocks);
  return (empty ??= convert(EMPTY));
}
