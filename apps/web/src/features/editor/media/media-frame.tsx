import type { BlockNoteEditor } from '@blocknote/core';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Captions,
  Download,
  ExternalLink,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { mediaSrc } from '@/features/files/file-url';
import { MediaSource } from './media-panel';

export type MediaBlock = {
  id: string;
  type: string;
  props: {
    url: string;
    name: string;
    caption: string;
    previewWidth?: number;
    textAlignment?: 'left' | 'center' | 'right' | 'justify';
  };
};

const ALIGNMENTS = [
  ['left', 'Align left', AlignLeft],
  ['center', 'Align center', AlignCenter],
  ['right', 'Align right', AlignRight],
] as const;

type Props = {
  block: MediaBlock;
  editor: BlockNoteEditor;
  onCaption: () => void;
};

/** Rasm yoki fayl ustiga borilganda chiqadigan tugmalar. Ko'ruvchida faqat ochish va yuklab olish. */
export function MediaActions({ block, editor, onCaption }: Props) {
  const { url, textAlignment } = block.props;
  const [isReplacing, setReplacing] = useState(false);
  const src = mediaSrc(url);
  const canEdit = editor.isEditable;
  return (
    <span
      contentEditable={false}
      className="bg-popover text-muted-foreground ring-foreground/10 absolute top-1.5 right-1.5 z-10 flex rounded-md p-0.5 opacity-0 [&_a]:text-inherit! [&_svg]:size-4! shadow-sm ring-1 group-focus-within/media:opacity-100 group-hover/media:opacity-100 has-aria-expanded:opacity-100"
    >
      {canEdit && (
        <>
          {textAlignment !== undefined &&
            ALIGNMENTS.map(([value, label, Icon]) => (
              <IconButton
                key={value}
                label={label}
                isPressed={textAlignment === value}
                onClick={() =>
                  editor.updateBlock(block.id, { props: { textAlignment: value } } as never)
                }
              >
                <Icon />
              </IconButton>
            ))}
          <IconButton label="Caption" onClick={onCaption}>
            <Captions />
          </IconButton>
          <Popover open={isReplacing} onOpenChange={setReplacing}>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Replace" title="Replace">
                <RefreshCw />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[min(420px,calc(100vw-32px))] p-0">
              <MediaSource blockId={block.id} onDone={() => setReplacing(false)} />
            </PopoverContent>
          </Popover>
        </>
      )}
      {src && (
        <>
          <Button asChild variant="ghost" size="icon-sm">
            <a href={src} target="_blank" rel="noopener noreferrer" aria-label="View original">
              <ExternalLink />
            </a>
          </Button>
          <Button asChild variant="ghost" size="icon-sm">
            <a
              href={mediaSrc(url, { download: true })!}
              download
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Download"
            >
              <Download />
            </a>
          </Button>
        </>
      )}
      {canEdit && (
        <IconButton label="Delete" onClick={() => editor.removeBlocks([block.id])}>
          <Trash2 />
        </IconButton>
      )}
    </span>
  );
}

type IconButtonProps = {
  label: string;
  isPressed?: boolean;
  onClick: () => void;
  children: ReactNode;
};

const IconButton = ({ label, isPressed, onClick, children }: IconButtonProps) => (
  <Button
    variant="ghost"
    size="icon-sm"
    aria-label={label}
    aria-pressed={isPressed}
    title={label}
    className={isPressed ? 'text-primary' : undefined}
    onClick={onClick}
  >
    {children}
  </Button>
);

type CaptionProps = Pick<Props, 'block' | 'editor'> & {
  /** Tugma bosilganda bo'sh izoh ham ochiladi */
  isOpen: boolean;
  onClose: () => void;
};

export function MediaCaption({ block, editor, isOpen, onClose }: CaptionProps) {
  const { caption } = block.props;
  // Yozilayotganda qiymat shu yerdan olinadi: muharrir uni kechroq qaytaradi va kursor sakrardi
  const [draft, setDraft] = useState<string | null>(null);
  if (!editor.isEditable) {
    return caption && <p className="text-muted-foreground w-full py-1.5 text-sm">{caption}</p>;
  }
  if (!caption && !isOpen && draft === null) return null;
  return (
    <input
      autoFocus={isOpen}
      aria-label="Caption"
      placeholder="Write a caption…"
      maxLength={2000}
      className="text-muted-foreground w-full bg-transparent py-1.5 text-sm outline-none"
      value={draft ?? caption}
      onFocus={() => setDraft(caption)}
      onChange={({ target }) => {
        setDraft(target.value);
        editor.updateBlock(block.id, { props: { caption: target.value } } as never);
      }}
      onBlur={() => {
        setDraft(null);
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== 'Escape') return;
        event.preventDefault();
        event.currentTarget.blur();
      }}
    />
  );
}
