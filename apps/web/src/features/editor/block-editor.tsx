'use client';

import '@blocknote/shadcn/style.css';
import './editor.css';
import { withCollaboration } from '@blocknote/core/yjs';
import { CONTENT_FRAGMENT, type PageKind } from '@nova/shared';
import { editorSchema } from '@nova/shared/editor-schema';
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
import { type ReactNode, type Ref, useImperativeHandle, useRef } from 'react';
import type { Doc } from 'yjs';
import { EDITOR_ATTRIBUTE } from '@/features/live/block-element';
import { BlockPeople } from '@/features/live/block-people';
import { useKeepCaret } from '@/features/live/use-keep-caret';
import { useKeepOthersText } from '@/features/live/use-keep-others-text';
import { useSharedBlocks } from '@/features/live/use-shared-blocks';
import { useMyPlace } from '@/features/live/use-my-place';
import { duplicateShortcut, turnIntoItems } from './block-actions';
import { BlockMenu } from './block-menu';
import { rejectDroppedFiles, rejectPastedFiles } from './reject-files';
import { editorDictionary, toggleShortcut } from './schema';
import { SlashMenu } from './slash-menu';
import { useEditorTheme } from './use-editor-theme';

export type EditorHandle = { focus: () => void };

type Props = {
  pageId: string;
  /** Sahifani ochganlarning umumiy hujjati: yozilgani o'zi saqlanadi va boshqalarga boradi */
  doc: Doc;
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

export default function BlockEditor(props: Props) {
  const { pageId, doc, editable, emptyState, onCreatePage, ref } = props;
  const theme = useEditorTheme();
  const container = useRef<HTMLDivElement>(null);
  const editor = useCreateBlockNote(
    withCollaboration({
      schema: editorSchema,
      dictionary: editorDictionary,
      extensions: [toggleShortcut, duplicateShortcut],
      collaboration: {
        fragment: doc.getXmlFragment(CONTENT_FRAGMENT),
        user: { name: '', color: '' }, // kursorlar o'rniga blok yonidagi avatarlar: `BlockPeople`
      },
      domAttributes: { editor: { 'aria-label': 'Page content' } },
      pasteHandler: rejectPastedFiles,
    }),
  );
  useMyPlace(pageId, container);
  useSharedBlocks(editor);
  useKeepCaret(editor, doc, pageId);
  useKeepOthersText(doc);
  useImperativeHandle(ref, () => ({ focus: () => editor.focus() }), [editor]);

  const isEmpty = useEditorState({ editor, selector: (state) => state.editor.isEmpty });

  return (
    <div ref={container} className="relative" {...{ [EDITOR_ATTRIBUTE]: pageId }}>
      <BlockPeople pageId={pageId} container={container} />
      <BlockNoteView
        editor={editor}
        editable={editable}
        theme={theme}
        onDropCapture={rejectDroppedFiles}
        formattingToolbar={false}
        sideMenu={false}
        slashMenu={false}
      >
        {editable && (
          <>
            <FormattingToolbarController formattingToolbar={Toolbar} />
            <SideMenuController sideMenu={BlockSideMenu} />
            <SlashMenu onCreatePage={onCreatePage} />
          </>
        )}
      </BlockNoteView>
      {editable && isEmpty && emptyState}
    </div>
  );
}
