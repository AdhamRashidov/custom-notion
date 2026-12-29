import type { Block, BlockNoteEditor, PartialBlock } from '@blocknote/core';
import { type FileDto, fileKind, filePath } from '@nova/shared';
import * as Y from 'yjs';
import { blockIdOf } from '@/features/live/block-element';
import { editBlock } from '@/features/live/edit-block';
import { acceptable, startUpload } from '@/features/files/uploads';

export const MEDIA_TYPES = ['image', 'video', 'audio', 'file'] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];
export const isMedia = (type: string): type is MediaType =>
  (MEDIA_TYPES as readonly string[]).includes(type);

/** Brauzer aytgan tur shunchaki taxmin: haqiqiysini server aniqlaydi. */
const isShownBy = (type: string, mime: string) => {
  const kind = fileKind(mime);
  if (type === 'image') return kind === 'image';
  if (type === 'video' || type === 'audio') return kind === 'video' || kind === 'audio';
  return true;
};

function attach(container: Y.XmlElement, { id, name, mime }: FileDto) {
  const content = container.get(0);
  if (!(content instanceof Y.XmlElement)) return;
  if (isShownBy(content.nodeName, mime)) {
    content.setAttribute('url', filePath(id));
    content.setAttribute('name', name);
    return;
  }
  // Masalan HEIC rasm yoki nomi almashtirilgan fayl: ko'rinmaydigan rasm o'rniga fayl bo'lib turadi
  const file = new Y.XmlElement('file');
  file.setAttribute('url', filePath(id));
  file.setAttribute('name', name);
  container.delete(0, 1);
  container.insert(0, [file]);
}

/** Tugagach blokka yoziladi; ungacha boshqalar oddiy bo'sh joyni ko'radi. */
export const uploadToBlock = (pageId: string, blockId: string, file: File) =>
  startUpload(blockId, pageId, file, (uploaded) =>
    editBlock(pageId, blockId, (block) => attach(block, uploaded)),
  );

const isBlank = ({ type, content, children }: Block) =>
  type === 'paragraph' && Array.isArray(content) && content.length === 0 && children.length === 0;

/** Har bir fayl uchun blok qo'yadi va hammasini birga yuklaydi. Bo'sh qator ustida bo'lsa uning o'rniga. */
export function insertFiles(
  editor: BlockNoteEditor,
  pageId: string,
  dropped: File[],
  near: Block,
  placement: 'before' | 'after' = 'after',
): void {
  const files = acceptable(dropped);
  if (files.length === 0) return;
  const blocks = files.map(({ type }): PartialBlock => ({
    id: crypto.randomUUID(),
    type: fileKind(type),
  }));
  if (isBlank(near)) editor.replaceBlocks([near], blocks);
  else editor.insertBlocks(blocks, near, placement);
  // Aks holda oxirgi rasm belgilangan bo'lib qoladi va yozilgan yoki qo'yilgan matn uning o'rnini oladi
  const last = blocks.at(-1)!.id!;
  const next = editor.getNextBlock(last);
  const [below] = next ? [next] : editor.insertBlocks([{ type: 'paragraph' }], last, 'after');
  editor.setTextCursorPosition(below!, 'start');
  editor.focus();
  files.forEach((file, i) => uploadToBlock(pageId, blocks[i]!.id!, file));
}

/** Word va Excel matn bilan birga rasm ham beradi: matn bo'lsa oddiy joylashtirish ishlayveradi. */
function filesOnly(data: DataTransfer | null): File[] {
  if (!data?.files.length || data.types.includes('blocknote/html')) return [];
  if (data.getData('text/plain').trim()) return [];
  // Brauzerdagi "Copy image" rasmning o'zi bilan birga `<img>` ham qo'yadi
  const html = new DOMParser().parseFromString(data.getData('text/html'), 'text/html');
  return html.body.textContent.trim() ? [] : [...data.files];
}

export function pasteFiles(editor: BlockNoteEditor, pageId: string, event: ClipboardEvent) {
  const files = filesOnly(event.clipboardData);
  if (files.length === 0) return false;
  insertFiles(editor, pageId, files, editor.getTextCursorPosition().block);
  return true;
}

/** Fayl tashlangan balandlikdagi blok, yo'q bo'lsa oxirgisi. */
export function dropFiles(
  editor: BlockNoteEditor,
  pageId: string,
  files: File[],
  { clientX, clientY }: { clientX: number; clientY: number },
): void {
  const box = editor.domElement?.getBoundingClientRect();
  const inside = box && Math.min(Math.max(clientX, box.left + 40), box.right - 8);
  const element = document.elementFromPoint(inside ?? clientX, clientY);
  const id = blockIdOf(element);
  const target = id && editor.getBlock(id);
  if (!target) return insertFiles(editor, pageId, files, editor.document.at(-1)!);
  const { top, height } = element!.closest('.bn-block-outer')!.getBoundingClientRect();
  insertFiles(editor, pageId, files, target, clientY < top + height / 2 ? 'before' : 'after');
}
