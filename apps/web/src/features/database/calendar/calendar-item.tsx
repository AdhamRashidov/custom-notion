'use client';

import type { PointerEvent, ReactNode } from 'react';
import { pageTitle } from '@/features/pages/page-tree';
import { cn } from '@/lib/utils';
import type { Row } from '../rows';

export type CalendarActions = {
  openRowId: string | null;
  onOpenRow: (id: string) => void;
};

type Props = CalendarActions & {
  row: Row;
  isDragged: boolean;
  /** Berilmasa surib bo'lmaydi */
  onDragStart?: (event: PointerEvent<HTMLElement>) => void;
  className?: string;
  /** Cho'zish tutqichlari */
  handles?: ReactNode;
  children: ReactNode;
};

export function CalendarItem({
  row,
  openRowId,
  onOpenRow,
  isDragged,
  onDragStart,
  className,
  handles,
  children,
}: Props) {
  return (
    <div
      data-item={row.page.id}
      className={cn('pointer-events-auto relative min-w-0 select-none', className)}
    >
      <button
        type="button"
        aria-label={`Open ${pageTitle(row.page)}`}
        title={pageTitle(row.page)}
        className={cn(
          'bg-popover ring-foreground/10 hover:bg-secondary focus-visible:ring-ring flex size-full min-h-7 items-start overflow-hidden rounded-[inherit] px-1.5 py-0.5 text-left shadow-xs ring-1 outline-none focus-visible:ring-2',
          openRowId === row.page.id && 'bg-secondary',
          isDragged && 'cursor-grabbing opacity-70 shadow-md',
        )}
        onClick={() => onOpenRow(row.page.id)}
        onPointerDown={onDragStart}
      >
        {children}
      </button>
      {handles}
    </div>
  );
}
