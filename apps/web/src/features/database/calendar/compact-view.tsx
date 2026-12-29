'use client';

import { Plus } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from '../database-context';
import { DatedContent } from '../dated-content';
import { addDays, dayOf, formatLocal, monthStart, weekStart } from '../dates';
import { CalendarHeader } from './calendar-header';
import { CalendarItem } from './calendar-item';
import type { RangeProps } from './calendar-view';
import { daysOfWeek, firstWeekOf, lastDay } from './layout';

const MAX_DOTS = 3;

/** Telefonda: kunlarda nuqtalar, tanlangan kunning sahifalari ostida. */
export function CompactView({
  dated,
  today,
  openRowId,
  onOpenRow,
  onAdd,
  children,
}: RangeProps & { children: ReactNode }) {
  const { view } = useDatabaseContext();
  const [selected, setSelected] = useState(today);
  const month = monthStart(selected);
  const weeks: string[] = [];
  const nextMonth = monthStart(month, 1);
  for (let w = firstWeekOf(month, view.showWeekends); w < nextMonth; w = addDays(w, 7)) {
    weeks.push(w);
  }
  const on = (day: string) =>
    dated.filter(({ value }) => dayOf(value.start) <= day && day <= lastDay(value));

  return (
    <>
      <CalendarHeader
        month={month}
        unit="month"
        onGo={(step) => setSelected(step ? monthStart(month, step) : today)}
        days={daysOfWeek(weekStart(today), view.showWeekends)}
      >
        {children}
      </CalendarHeader>
      {weeks.map((monday) => (
        <div key={monday} className="flex">
          {daysOfWeek(monday, view.showWeekends).map((day) => {
            const count = on(day).length;
            return (
              <button
                key={day}
                type="button"
                aria-label={`${formatLocal(day)}, ${count} pages`}
                aria-pressed={day === selected}
                className="flex h-12 flex-1 flex-col items-center gap-0.5 pt-1 text-sm"
                onClick={() => setSelected(day)}
              >
                <span
                  className={cn(
                    'grid size-7 place-items-center rounded-full',
                    day.slice(0, 7) !== month.slice(0, 7) && 'text-muted-foreground opacity-70',
                    day === selected && 'bg-secondary',
                    day === today && 'bg-today text-today-foreground',
                  )}
                >
                  {Number(day.slice(8))}
                </span>
                <span className="flex gap-0.5">
                  {Array.from({ length: Math.min(count, MAX_DOTS) }, (_, dot) => (
                    <span key={dot} className="bg-muted-foreground size-1 rounded-full" />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      ))}
      <div className="mt-2 space-y-1.5 border-t pt-3">
        <h3 className="text-muted-foreground px-1 text-xs">{formatLocal(selected)}</h3>
        {on(selected).map(({ row }) => (
          <CalendarItem
            key={row.page.id}
            row={row}
            isDragged={false}
            className="rounded-md"
            openRowId={openRowId}
            onOpenRow={onOpenRow}
          >
            <DatedContent row={row} />
          </CalendarItem>
        ))}
        {onAdd && (
          <button
            type="button"
            className="text-muted-foreground hover:bg-accent flex h-9 w-full items-center gap-1.5 rounded-md px-1.5 text-sm"
            onClick={() => onAdd({ start: selected, end: null })}
          >
            <Plus className="size-4" /> New page
          </button>
        )}
      </div>
    </>
  );
}
