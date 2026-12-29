import { BlockNoteSchema, createHeadingBlockSpec, defaultBlockSpecs } from '@blocknote/core';

const { paragraph, bulletListItem, numberedListItem, checkListItem, toggleListItem } =
  defaultBlockSpecs;
const { quote, codeBlock, divider, table } = defaultBlockSpecs;
const { image, video, audio, file } = defaultBlockSpecs;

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
    image,
    video,
    audio,
    file,
  },
});
