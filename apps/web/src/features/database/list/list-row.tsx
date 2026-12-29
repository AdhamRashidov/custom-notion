'use client';

import Link from 'next/link';
import { useState } from 'react';
import { pageTitle } from '@/features/pages/page-tree';
import { pageHref } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { type CardProps, openOnClick } from '../card/card';
import { CardActions } from '../card/card-actions';
import { CardProperties } from '../card/card-properties';
import { CardTitle, CardTitleEditor } from '../card/card-title';
import { useCardEditing } from '../card/use-card-editing';

export function ListRow({
  row,
  isNaming,
  onNamed,
  isOpen,
  onOpen,
  moves,
  marker,
  dragProps,
  dropProps,
}: CardProps) {
  const { page } = row;
  const { isEditing, startEditing, finish, onBlur } = useCardEditing(isNaming, onNamed);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  return (
    <div
      role="listitem"
      className={cn(
        'group/card relative rounded-md',
        isOpen || isMenuOpen ? 'bg-primary/10' : 'hover:bg-accent',
        marker === 'before' && 'shadow-[inset_0_2px_var(--primary)]',
        marker === 'after' && 'shadow-[inset_0_-2px_var(--primary)]',
      )}
      onBlur={onBlur}
      {...dropProps}
      {...(!isEditing && dragProps)}
    >
      {!isEditing && (
        <Link
          href={pageHref(page)}
          draggable={false}
          prefetch={false}
          aria-label={pageTitle(page)}
          className="focus-visible:ring-ring absolute inset-0 rounded-md outline-none focus-visible:ring-2"
          onClick={openOnClick(onOpen)}
        />
      )}
      <div className="pointer-events-none relative flex min-h-[31px] items-center gap-3 px-2">
        <div className={cn('min-w-24', isEditing ? 'flex-1' : 'shrink')}>
          {isEditing ? (
            <CardTitleEditor page={page} onDone={finish} />
          ) : (
            <CardTitle page={page} wrap={false} showIcon />
          )}
        </div>
        <CardProperties row={row} inline showEmpty={isEditing} />
      </div>
      {!isEditing && (
        <CardActions
          row={row}
          moves={moves}
          onOpen={onOpen}
          onEdit={startEditing}
          isMenuOpen={isMenuOpen}
          onMenuOpenChange={setIsMenuOpen}
          className="top-[3px] right-1"
        />
      )}
    </div>
  );
}
