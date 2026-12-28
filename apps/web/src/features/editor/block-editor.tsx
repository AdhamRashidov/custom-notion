'use client';

import '@blocknote/shadcn/style.css';
import './editor.css';
import type { ContentBlock, PageKind } from '@nova/shared';
import {
  BasicTextStyleButton,
  BlockTypeSelect,
  ColorStyleButton,
  CreateLinkButton,
  FormattingToolbar,
  FormattingToolbarController,
  SideMenu,
  SideMenuController,
  useBlockNoteEditor,
  useCreateBlockNote,
  useEditorState,
} from '@blocknote/react';
import { BlockNoteView } from '@blocknote/shadcn';
import { useTheme } from 'next-themes';
import { type ReactNode, type Ref, useImperativeHandle } from 'react';
import { duplicateShortcut, turnIntoItems } from './block-actions';
import { BlockMenu } from './block-menu';
import type { ContentSession } from './content-session';
import { rejectDroppedFiles, rejectPastedFiles } from './reject-files';
import { editorDictionary, editorSchema, toggleShortcut } from './schema';
import { SlashMenu } from './slash-menu';
import { useAutosave } from './use-page-content';

export type EditorHandle = { focus: () => void };

type Props = {
  session: ContentSession;
  editable: boolean;
  emptyState?: ReactNode;
  onCreatePage: (kind: PageKind) => void;
  ref?: Ref<EditorHandle>;
};

const Toolbar = () => (
  <FormattingToolbar>
    <BlockTypeSelect items={turnIntoItems(useBlockNoteEditor())} />
    <BasicTextStyleButton basicTextStyle="bold" />
    <BasicTextStyleButton basicTextStyle="italic" />
    <BasicTextStyleButton basicTextStyle="underline" />
    <BasicTextStyleButton basicTextStyle="strike" />
    <BasicTextStyleButton basicTextStyle="code" />
    <ColorStyleButton />
    <CreateLinkButton />
  </FormattingToolbar>
);
const BlockSideMenu = () => <SideMenu dragHandleMenu={BlockMenu} />;

export default function BlockEditor({ session, editable, emptyState, onCreatePage, ref }: Props) {
  const { resolvedTheme } = useTheme();
  const editor = useCreateBlockNote({
    schema: editorSchema,
    dictionary: editorDictionary,
    extensions: [toggleShortcut, duplicateShortcut],
    // Bloklarni shu muharrirning o'zi yozgan; server ularni o'zgartirmaydi
    initialContent: session.blocks.length ? (session.blocks as never) : undefined,
    domAttributes: { editor: { 'aria-label': 'Page content' } },
    pasteHandler: rejectPastedFiles,
  });
  const scheduleSave = useAutosave(session, () => editor.document as ContentBlock[]);
  useImperativeHandle(ref, () => ({ focus: () => editor.focus() }), [editor]);

  const isEmpty = useEditorState({ editor, selector: (state) => state.editor.isEmpty });

  return (
    <>
      <BlockNoteView
        editor={editor}
        editable={editable}
        theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        onChange={scheduleSave}
        onDropCapture={rejectDroppedFiles}
        formattingToolbar={false}
        sideMenu={false}
        slashMenu={false}
      >
        <FormattingToolbarController formattingToolbar={Toolbar} />
        <SideMenuController sideMenu={BlockSideMenu} />
        <SlashMenu onCreatePage={onCreatePage} />
      </BlockNoteView>
      {editable && isEmpty && emptyState}
    </>
  );
}
