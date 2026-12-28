import {
  type Block,
  type BlockNoteEditor,
  createExtension,
  type PartialBlock,
} from '@blocknote/core';
import { type BlockTypeSelectItem, blockTypeSelectItems } from '@blocknote/react';
import { Code } from 'lucide-react';
import { BLOCK_MENU } from './schema';

/** Nusxadagi bloklar yangi id oladi, aks holda hujjatda takror id paydo bo'ladi. */
const withoutIds = ({ id: _id, children, ...block }: Block): PartialBlock =>
  ({ ...block, children: children.map(withoutIds) }) as PartialBlock;

export const duplicateBlock = (editor: BlockNoteEditor, block: Block) =>
  editor.insertBlocks([withoutIds(block)], block, 'after');

/** Notion'dagi kabi ⌘D. */
export const duplicateShortcut = createExtension({
  key: 'duplicate-shortcut',
  keyboardShortcuts: {
    'Mod-d': ({ editor }) => {
      duplicateBlock(editor as never, editor.getTextCursorPosition().block as never);
      return true;
    },
  },
});

/** Blokni aylantirish mumkin bo'lgan turlar, "/" menyusi tartibida. */
export function turnIntoItems(editor: BlockNoteEditor): BlockTypeSelectItem[] {
  const code: BlockTypeSelectItem = { name: 'Code', type: 'codeBlock', icon: Code };
  const items = [...blockTypeSelectItems(editor), code];
  return BLOCK_MENU.flatMap(([title]) => items.filter(({ name }) => name === title));
}
