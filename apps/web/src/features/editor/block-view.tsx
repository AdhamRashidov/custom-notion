'use client';

import '@blocknote/shadcn/style.css';
import './editor.css';
import type { ContentBlock } from '@nova/shared';
import { useCreateBlockNote } from '@blocknote/react';
import { BlockNoteView } from '@blocknote/shadcn';
import { editorSchema } from './schema';
import { useEditorTheme } from './use-editor-theme';

/** Faqat o'qish: saqlash sessiyasi ham, menyular ham yo'q. */
export default function BlockView({ blocks }: { blocks: ContentBlock[] }) {
  const theme = useEditorTheme();
  const editor = useCreateBlockNote({
    schema: editorSchema,
    initialContent: blocks.length ? (blocks as never) : undefined,
    domAttributes: { editor: { 'aria-label': 'Page content' } },
  });
  return (
    <BlockNoteView
      editor={editor}
      editable={false}
      theme={theme}
      formattingToolbar={false}
      sideMenu={false}
      slashMenu={false}
    />
  );
}
