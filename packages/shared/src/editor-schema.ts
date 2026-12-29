import { BlockNoteSchema, createHeadingBlockSpec, defaultBlockSpecs } from '@blocknote/core';

// Fayl bloklari (rasm, video, audio) saqlash joyi paydo bo'lgach qo'shiladi
const { paragraph, bulletListItem, numberedListItem, checkListItem, toggleListItem } =
  defaultBlockSpecs;
const { quote, codeBlock, divider, table } = defaultBlockSpecs;

/** Sahifada bo'lishi mumkin bo'lgan bloklar: muharrir ham, eski kontentni o'giruvchi server ham shundan. */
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
