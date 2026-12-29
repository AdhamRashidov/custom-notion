import { FilePanelExtension } from '@blocknote/core/extensions';
import {
  FilePanelController,
  type FilePanelProps,
  useBlockNoteEditor,
  useExtension,
} from '@blocknote/react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LinkForm } from '@/features/files/link-form';
import { UploadButton } from '@/features/files/upload-button';
import { insertFiles, isMedia, type MediaType, uploadToBlock } from './insert-files';
import { usePageId } from './page-id-context';

const ACCEPT: Record<MediaType, string | undefined> = {
  image: 'image/*',
  video: 'video/*',
  audio: 'audio/*',
  file: undefined,
};

/** Kompyuterdan yoki havoladan. Yangi blokda ham, "Replace" da ham shu. */
export function MediaSource({ blockId, onDone }: { blockId: string; onDone: () => void }) {
  const editor = useBlockNoteEditor();
  const pageId = usePageId();
  const block = editor.getBlock(blockId);
  if (!block || !isMedia(block.type)) return null;
  const isNew = !(block.props as { url: string }).url;
  const upload = ([first, ...others]: File[]) => {
    uploadToBlock(pageId, blockId, first!);
    if (others.length > 0) insertFiles(editor, pageId, others, block);
    onDone();
  };
  return (
    <Tabs defaultValue="upload">
      <TabsList>
        <TabsTrigger value="upload">Upload</TabsTrigger>
        <TabsTrigger value="link">Link</TabsTrigger>
      </TabsList>
      <TabsContent value="upload" className="p-3">
        <UploadButton autoFocus accept={ACCEPT[block.type]} multiple={isNew} onFiles={upload} />
      </TabsContent>
      <TabsContent value="link">
        <LinkForm
          placeholder={`Paste the ${block.type} link…`}
          submitLabel={`Embed ${block.type}`}
          onSubmit={(url) => {
            const name = decodeURIComponent(new URL(url).pathname.split('/').at(-1) ?? '') || url;
            editor.updateBlock(blockId, { props: { url, name } });
            onDone();
          }}
        />
      </TabsContent>
    </Tabs>
  );
}

function MediaPanel({ blockId }: FilePanelProps) {
  const panel = useExtension(FilePanelExtension);
  const editor = useBlockNoteEditor();
  return (
    <div
      role="dialog"
      aria-label="Add media"
      className="bg-popover text-popover-foreground ring-foreground/10 flex w-[min(518px,calc(100vw-32px))] flex-col rounded-lg shadow-md ring-1"
    >
      <MediaSource
        blockId={blockId}
        onDone={() => {
          panel.closeMenu();
          editor.focus(); // aks holda ⌘Z va yozilgan harflar hech qayerga bormaydi
        }}
      />
    </div>
  );
}

/** Bo'sh blok ostida, o'rtada ochiladigan oyna. */
export const MediaPanelController = () => (
  <FilePanelController
    filePanel={MediaPanel}
    floatingUIOptions={{
      useFloatingOptions: { placement: 'bottom' },
    }}
  />
);
