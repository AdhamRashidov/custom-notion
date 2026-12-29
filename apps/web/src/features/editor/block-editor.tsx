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
import { type DragEvent, type ReactNode, type Ref, useImperativeHandle, useRef } from 'react';
import type { Doc } from 'yjs';
import { EDITOR_ATTRIBUTE } from '@/features/live/block-element';
import { BlockPeople } from '@/features/live/block-people';
import { useKeepCaret } from '@/features/live/use-keep-caret';
import { useKeepOthersText } from '@/features/live/use-keep-others-text';
import { useSharedBlocks } from '@/features/live/use-shared-blocks';
import { useMyPlace } from '@/features/live/use-my-place';
import { duplicateShortcut, turnIntoItems } from './block-actions';
import { BlockMenu } from './block-menu';
import { dropFiles, isMedia, pasteFiles } from './media/insert-files';
import { mediaBlocks } from './media/media-blocks';
import { MediaPanelController } from './media/media-panel';
import { PageIdContext } from './media/page-id-context';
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

const schema = editorSchema.extend({ blockSpecs: mediaBlocks });

const Toolbar = () => {
  const editor = useBlockNoteEditor();
  const isTextSelected = useEditorState({
    editor,
    selector: () => !isMedia(editor.getTextCursorPosition().block.type),
  });
  return isTextSelected && <TextToolbar />; // rasmning tugmalari o'zining ustida
};
const TextToolbar = () => (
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
      schema,
      dictionary: editorDictionary,
      extensions: [toggleShortcut, duplicateShortcut],
      collaboration: {
        fragment: doc.getXmlFragment(CONTENT_FRAGMENT),
        user: { name: '', color: '' }, // kursorlar o'rniga blok yonidagi avatarlar: `BlockPeople`
      },
      domAttributes: { editor: { 'aria-label': 'Page content' } },
      pasteHandler: ({ event, editor, defaultPasteHandler }) =>
        pasteFiles(editor as never, pageId, event) || defaultPasteHandler(),
    }),
  );
  useMyPlace(pageId, container);
  useSharedBlocks(editor);
  useKeepCaret(editor, doc, pageId);
  useKeepOthersText(doc);
  useImperativeHandle(ref, () => ({ focus: () => editor.focus() }), [editor]);

  const isEmpty = useEditorState({ editor, selector: (state) => state.editor.isEmpty });

  /** Aks holda brauzer tashlangan faylni o'zi ochib, sahifadan chiqib ketadi. */
  const onDropCapture = (event: DragEvent) => {
    const files = [...event.dataTransfer.files];
    if (files.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    if (editable) dropFiles(editor as never, pageId, files, event);
  };

  return (
    <div ref={container} className="relative" {...{ [EDITOR_ATTRIBUTE]: pageId }}>
      <BlockPeople pageId={pageId} container={container} />
      <PageIdContext value={pageId}>
        <BlockNoteView
          editor={editor}
          editable={editable}
          theme={theme}
          onDropCapture={onDropCapture}
          formattingToolbar={false}
          sideMenu={false}
          slashMenu={false}
          filePanel={false}
        >
          {editable && (
            <>
              <FormattingToolbarController formattingToolbar={Toolbar} />
              <SideMenuController sideMenu={BlockSideMenu} />
              <MediaPanelController />
              <SlashMenu onCreatePage={onCreatePage} />
            </>
          )}
        </BlockNoteView>
      </PageIdContext>
      {editable && isEmpty && emptyState}
    </div>
  );
}
