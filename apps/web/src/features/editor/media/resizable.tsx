import type { BlockNoteEditor } from '@blocknote/core';
import { type PointerEvent, type ReactNode, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import type { MediaBlock } from './media-frame';

const MIN_WIDTH = 64;

type Props = { block: MediaBlock; editor: BlockNoteEditor; children: ReactNode };

/** Rasm va videoning kengligi chetidagi tutqichdan o'zgaradi; boshqalarga qo'yib yuborilgach boradi. */
export function Resizable({ block, editor, children }: Props) {
  const { previewWidth, textAlignment } = block.props;
  const [draft, setDraft] = useState<number | null>(null);
  const width = draft ?? previewWidth;
  // O'rtadagi rasm ikki tomonga teng kengayadi
  const speed = textAlignment === 'center' ? 2 : 1;
  const save = () => {
    if (draft !== null) editor.updateBlock(block.id, { props: { previewWidth: draft } } as never);
    setDraft(null);
  };
  const handle = { speed, onResize: setDraft, onEnd: save, onCancel: () => setDraft(null) };
  return (
    <div
      className="relative max-w-full [&>:first-child]:block [&>:first-child]:w-full [&>:first-child]:max-w-full"
      style={{ width: width ?? 'fit-content' }}
    >
      {children}
      {editor.isEditable && (
        <>
          <Handle side="left" {...handle} />
          <Handle side="right" {...handle} />
        </>
      )}
    </div>
  );
}

type HandleProps = {
  side: 'left' | 'right';
  speed: number;
  onResize: (width: number) => void;
  onEnd: () => void;
  onCancel: () => void;
};

function Handle({ side, speed, onResize, onEnd, onCancel }: HandleProps) {
  const start = useRef<{ x: number; width: number; max: number } | null>(null);
  const direction = side === 'right' ? speed : -speed;
  return (
    <div
      aria-hidden
      className={cn(
        'absolute top-1/2 h-12 max-h-1/2 w-1.5 -translate-y-1/2 cursor-ew-resize touch-none rounded-full border border-white/90 bg-black/60 opacity-0 group-hover/media:opacity-100',
        side === 'left' ? 'left-1' : 'right-1',
      )}
      onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
        event.preventDefault();
        const { currentTarget: handle, clientX: x, pointerId } = event;
        handle.setPointerCapture(pointerId);
        const max = handle.closest('.bn-block-content')!.clientWidth;
        start.current = { x, width: handle.parentElement!.clientWidth, max };
      }}
      onPointerMove={({ clientX }) => {
        if (!start.current) return;
        const { x, width, max } = start.current;
        const wanted = width + (clientX - x) * direction;
        onResize(Math.round(Math.min(max, Math.max(MIN_WIDTH, wanted))));
      }}
      onPointerUp={() => {
        start.current = null;
        onEnd();
      }}
      onPointerCancel={() => {
        start.current = null;
        onCancel();
      }}
    />
  );
}
