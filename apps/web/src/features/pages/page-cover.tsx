'use client';

import type { PageDto } from '@nova/shared';
import { Download } from 'lucide-react';
import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CoverImage, coverSrc } from './cover-image';
import { CoverPicker } from './cover-picker';
import { canRename } from './page-permissions';
import { useUpdatePage } from './use-pages';

type Props = { page: PageDto; className?: string };

/** Sahifa tepasidagi keng rasm yoki rang. */
export function PageCover({ page, className }: Props) {
  if (!page.cover) return null;
  const frame = cn('group/cover relative h-[min(30vh,280px)] shrink-0 overflow-hidden', className);
  return canRename(page) ? (
    <EditableCover page={page} className={frame} />
  ) : (
    <div className={frame}>
      <CoverImage page={page} />
    </div>
  );
}

const KEY_STEPS: Record<string, number> = { ArrowUp: -5, ArrowDown: 5 };
const within = (percent: number) => Math.round(Math.min(100, Math.max(0, percent)));

function EditableCover({ page, className }: Props) {
  const { edit, save } = useUpdatePage(page);
  /** Hali saqlanmagan joyi; null = surilmayapti */
  const [position, setPosition] = useState<number | null>(null);
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ y: number; from: number } | null>(null);
  const change = (changes: Pick<Partial<PageDto>, 'cover' | 'coverPosition'>) => {
    edit(changes);
    save();
  };
  const src = coverSrc(page.cover);

  const move = ({ clientY }: PointerEvent) => {
    const { current: img } = image;
    if (!drag.current || !img) return;
    // Rasmning ko'rinmay turgan balandligi: shuncha piksel surilsa 0 dan 100% gacha o'tadi
    const hidden = (img.clientWidth * img.naturalHeight) / img.naturalWidth - img.clientHeight;
    if (hidden <= 0) return;
    setPosition(within(drag.current.from + ((drag.current.y - clientY) / hidden) * 100));
  };
  const nudge = (event: KeyboardEvent) => {
    const step = KEY_STEPS[event.key];
    if (event.key === 'Escape') setPosition(null);
    else if (step) setPosition((now) => within((now ?? 0) + step));
    else return;
    event.preventDefault();
  };

  if (position !== null) {
    return (
      <div className={className}>
        <CoverImage
          ref={image}
          page={{ cover: page.cover, coverPosition: position }}
          role="slider"
          tabIndex={0}
          aria-label="Cover position"
          aria-orientation="vertical"
          aria-valuenow={position}
          className="cursor-grab touch-none active:cursor-grabbing"
          onKeyDown={nudge}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { y: event.clientY, from: position };
          }}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        />
        <p className="pointer-events-none absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-md bg-black/50 px-3 py-1 text-xs text-white">
          Drag image to reposition
        </p>
        <Pill isVisible>
          <PillButton
            autoFocus
            onClick={() => {
              change({ coverPosition: position });
              setPosition(null);
            }}
          >
            Save position
          </PillButton>
          <PillButton onClick={() => setPosition(null)}>Cancel</PillButton>
        </Pill>
      </div>
    );
  }
  return (
    <div className={className}>
      <CoverImage page={page} />
      <Pill>
        <CoverPicker page={page} onChange={(cover) => change({ cover, coverPosition: 50 })}>
          <PillButton>Change</PillButton>
        </CoverPicker>
        {src && (
          <>
            <PillButton onClick={() => setPosition(page.coverPosition)}>Reposition</PillButton>
            <PillButton asChild>
              <a
                href={coverSrc(page.cover, { download: true })!}
                download
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Download cover"
              >
                <Download />
              </a>
            </PillButton>
          </>
        )}
      </Pill>
    </div>
  );
}

const Pill = ({ isVisible, ...props }: { isVisible?: boolean; children: React.ReactNode }) => (
  <div
    className={cn(
      'bg-popover ring-foreground/10 absolute top-3 right-3 z-10 flex divide-x overflow-hidden rounded-md shadow-sm ring-1',
      !isVisible &&
        'opacity-0 group-focus-within/cover:opacity-100 group-hover/cover:opacity-100 has-aria-expanded:opacity-100 [@media(hover:none)]:opacity-100',
    )}
    {...props}
  />
);

const PillButton = (props: React.ComponentProps<typeof Button>) => (
  <Button variant="ghost" size="sm" className="text-muted-foreground rounded-none" {...props} />
);
