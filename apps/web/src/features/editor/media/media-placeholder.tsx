import { FilePanelExtension } from '@blocknote/core/extensions';
import { useDictionary, useExtension } from '@blocknote/react';
import {
  File as FileIcon,
  Image as ImageIcon,
  type LucideIcon,
  Video,
  Volume2,
} from 'lucide-react';
import { UploadStatus } from '@/features/files/upload-status';
import { useUploads } from '@/features/files/uploads';
import type { MediaType } from './insert-files';

export const MEDIA_ICONS: Record<MediaType, LucideIcon> = {
  image: ImageIcon,
  video: Video,
  audio: Volume2,
  file: FileIcon,
};

const BOX = 'bg-secondary/60 flex min-h-[46px] w-full items-center gap-2.5 rounded-lg px-3 text-sm';

type Props = { blockId: string; type: MediaType; canEdit: boolean };

/** Hali fayli yo'q blok. Faqat ko'ruvchida u hech narsa anglatmaydi, shuning uchun chiqmaydi. */
export function MediaPlaceholder({ blockId, type, canEdit }: Props) {
  const upload = useUploads((uploads) => uploads[blockId]);
  const panel = useExtension(FilePanelExtension);
  const dictionary = useDictionary();
  if (!canEdit) return null;
  const Icon = MEDIA_ICONS[type];
  if (upload) {
    return (
      <div className={BOX}>
        <Icon aria-hidden className="text-muted-foreground size-5 shrink-0" />
        <UploadStatus uploadKey={blockId} upload={upload} />
      </div>
    );
  }
  return (
    <button
      type="button"
      className={`${BOX} text-muted-foreground hover:bg-secondary text-left`}
      onMouseDown={(event) => event.preventDefault()} // kursor muharrirda qoladi
      onClick={() => panel.showMenu(blockId)}
    >
      <Icon aria-hidden className="size-5 shrink-0" />
      {dictionary.file_blocks.add_button_text[type]}
    </button>
  );
}
