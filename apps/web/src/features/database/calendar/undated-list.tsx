'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { DatedContent } from '../dated-content';
import type { Schedule } from '../use-schedule';
import { type CalendarActions, CalendarItem } from './calendar-item';
import { dayAt } from './day-at';

const PAGE_SIZE = 50;

type Props = CalendarActions & { schedule: Schedule };

/** Sanasi yo'q sahifalar; kunga sudrab olib borilsa sana oladi. */
export function UndatedList({ schedule, onOpenRow, openRowId }: Props) {
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const { undated } = schedule;
  if (undated.length === 0) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="text-muted-foreground px-1.5 text-sm font-normal">
          No date ({undated.length})
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className={cn(
          'max-h-80 w-72 gap-1.5 overflow-y-auto p-2',
          schedule.draggedId && 'pointer-events-none opacity-0', // ostidagi kunlarga ham tushsin
        )}
      >
        <h3 className="text-muted-foreground px-1 text-xs">Drag a page onto a day</h3>
        {undated.slice(0, limit).map((row) => (
          <CalendarItem
            key={row.page.id}
            row={row}
            isDragged={false}
            openRowId={openRowId}
            onOpenRow={(id) => {
              setOpen(false);
              onOpenRow(id);
            }}
            onDragStart={
              schedule.canMove(row)
                ? (event) =>
                    schedule.begin(event, row.page.id, (at) => {
                      const day = dayAt(at);
                      return day ? { start: day, end: null } : null;
                    })
                : undefined
            }
            className="shrink-0 rounded-md"
          >
            <DatedContent row={row} />
          </CalendarItem>
        ))}
        {undated.length > limit && (
          <Button variant="ghost" onClick={() => setLimit(limit + PAGE_SIZE)}>
            Load more ({undated.length - limit})
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
