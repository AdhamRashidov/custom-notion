'use client';

import { TITLE_ID } from '@nova/shared';
import Link from 'next/link';
import { type ComponentProps, type MouseEvent, type ReactNode, useState } from 'react';
import { pageTitle } from '@/features/pages/page-tree';
import { pageHref } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from '../database-context';
import type { RowMoves } from '../group/use-row-moves';
import type { Row } from '../rows';
import { CardActions, type OpenRow } from './card-actions';
import { CardProperties } from './card-properties';
import { CardTitle, CardTitleEditor } from './card-title';
import { useCardEditing } from './use-card-editing';

export type CardProps = {
  row: Row;
  isNaming: boolean;
  onNamed: () => void;
  isOpen: boolean;
  onOpen: OpenRow;
  /** O'zgartira olmaydigan odamda bo'lmaydi */
  moves?: RowMoves;
  marker?: 'before' | 'after';
  dragProps?: ComponentProps<'div'>;
  dropProps: ComponentProps<'div'>;
};

/** Yangi oynada ochish brauzerning o'zida qoladi. */
export const openOnClick = (onOpen: OpenRow) => (event: MouseEvent) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  onOpen();
};

type Props = CardProps & { cover?: ReactNode; markerClassName: string };

/** Board va Gallery kartasi. Butun yuzasi havola, ustidagi qiymatlar esa alohida bosiladi. */
export function Card({
  row,
  isNaming,
  onNamed,
  isOpen,
  onOpen,
  moves,
  marker,
  markerClassName,
  dragProps,
  dropProps,
  cover,
}: Props) {
  const { view } = useDatabaseContext();
  const { page } = row;
  const { isEditing, startEditing, finish, onBlur } = useCardEditing(isNaming, onNamed);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  return (
    <div
      role="listitem"
      className={cn(
        'group/card ring-foreground/10 relative rounded-[10px] shadow-xs ring-1',
        isOpen || isMenuOpen
          ? 'bg-[color-mix(in_srgb,var(--card),var(--primary)_10%)]'
          : 'bg-card hover:bg-[color-mix(in_srgb,var(--card),var(--foreground)_3%)]',
        isEditing && 'ring-primary/50 ring-2',
      )}
      onBlur={onBlur}
      {...dropProps}
      {...(!isEditing && dragProps)}
    >
      {marker && (
        <span
          aria-hidden
          className={cn('bg-primary/50 absolute z-10 rounded-full', markerClassName)}
          data-marker={marker}
        />
      )}
      {!isEditing && (
        <Link
          href={pageHref(page)}
          draggable={false}
          prefetch={false}
          aria-label={pageTitle(page)}
          className="focus-visible:ring-ring absolute inset-0 rounded-[10px] outline-none focus-visible:ring-2"
          onClick={openOnClick(onOpen)}
        />
      )}
      {cover}
      <div className="pointer-events-none relative px-2.5 py-[9px]">
        {isEditing ? (
          <CardTitleEditor page={page} onDone={finish} />
        ) : (
          <CardTitle
            page={page}
            wrap={view.wrapped.includes(TITLE_ID)}
            className={cn(view.layout === 'gallery' && 'font-semibold')}
          />
        )}
        <CardProperties row={row} showEmpty={isEditing} />
      </div>
      {!isEditing && (
        <CardActions
          row={row}
          moves={moves}
          onOpen={onOpen}
          onEdit={startEditing}
          isMenuOpen={isMenuOpen}
          onMenuOpenChange={setIsMenuOpen}
          className="top-1.5 right-1.5"
        />
      )}
    </div>
  );
}
