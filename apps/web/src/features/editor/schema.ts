import {
  BlockNoteSchema,
  createExtension,
  createHeadingBlockSpec,
  defaultBlockSpecs,
} from '@blocknote/core';
import { en } from '@blocknote/core/locales';

// Fayl bloklari (rasm, video, audio) saqlash joyi paydo bo'lgach qo'shiladi
const { paragraph, bulletListItem, numberedListItem, checkListItem, toggleListItem } =
  defaultBlockSpecs;
const { quote, codeBlock, divider, table } = defaultBlockSpecs;

export const editorSchema = BlockNoteSchema.create({
  blockSpecs: {
    paragraph,
    heading: createHeadingBlockSpec({ levels: [1, 2, 3, 4] }),
    bulletListItem,
    numberedListItem,
    checkListItem,
    toggleListItem,
    quote,
    codeBlock,
    divider,
    table,
  },
});

/** Notion'da ">" toggle ochadi; BlockNote'da u iqtibos edi (iqtibos uchun `"` qoladi). */
export const toggleShortcut = createExtension({
  key: 'toggle-shortcut',
  runsBefore: ['quote-block-shortcuts'],
  inputRules: [{ find: /^>\s$/, replace: () => ({ type: 'toggleListItem', props: {} }) }],
});

const { slash_menu: menu } = en;

/** Blok nomlari Notion'dagidek; "/" menyusi ham, "Turn into" ham shulardan foydalanadi. */
export const editorDictionary = {
  ...en,
  placeholders: { ...en.placeholders, default: 'Press / to insert blocks' },
  slash_menu: {
    ...menu,
    paragraph: { ...menu.paragraph, title: 'Text' },
    bullet_list: { ...menu.bullet_list, title: 'Bulleted list' },
    numbered_list: { ...menu.numbered_list, title: 'Numbered list' },
    check_list: { ...menu.check_list, title: 'To-do list' },
    toggle_list: { ...menu.toggle_list, title: 'Toggle list' },
    code_block: { ...menu.code_block, title: 'Code' },
  },
};

export const PAGE_ITEM = 'Page';
export const DATABASE_ITEM = 'Database';
/** Menyudagi tartib va o'ngda ko'rinadigan markdown qisqartmasi. Bu yerda yo'q blok menyuga chiqmaydi. */
export const BLOCK_MENU: [title: string, shortcut?: string][] = [
  ['Text'],
  ['Heading 1', '#'],
  ['Heading 2', '##'],
  ['Heading 3', '###'],
  ['Heading 4', '####'],
  ['Bulleted list', '-'],
  ['Numbered list', '1.'],
  ['To-do list', '[]'],
  ['Toggle list', '>'],
  [PAGE_ITEM],
  [DATABASE_ITEM],
  ['Quote', '"'],
  ['Table'],
  ['Divider', '---'],
  ['Code', '```'],
];
