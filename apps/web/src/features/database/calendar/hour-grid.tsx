'use client';

import type { DateValue } from '@nova/shared';
import { type PointerEvent, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { atMinute, DAY_MINUTES, minutesOf, moveDate, resizeDate } from '../date-move';
import { dayOf, daysBetween, formatHour, formatTimes, isWeekend } from '../dates';
import { DatedContent } from '../dated-content';
import type { DatedRow, Schedule } from '../use-schedule';
import { useMinute } from '../use-minute';
import { type CalendarActions, CalendarItem } from './calendar-item';
import { dayAt } from './day-at';
import { layoutDay, type Slot } from './layout';

const HOUR = 48;
const STEP = 15;
const FIRST_HOUR = 8;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

const toPixels = (minutes: number) => (minutes / 60) * HOUR;
const snap = (minutes: number) => Math.round(minutes / STEP) * STEP;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

type Props = CalendarActions & {
  days: string[];
  items: DatedRow[];
  schedule: Schedule;
  onAdd?: (date: DateValue) => void;
};

export function HourGrid({ days, items, schedule, onAdd, ...actions }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const now = useMinute();
  useEffect(() => {
    scroller.current!.scrollTop = FIRST_HOUR * HOUR - 12;
  }, []);

  const minuteAt = ({ clientY }: { clientY: number }) =>
    ((clientY - grid.current!.getBoundingClientRect().top) / HOUR) * 60;

  const startMove = (slot: Slot<DatedRow>) => (event: PointerEvent<HTMLElement>) => {
    const { row, value } = slot.item;
    const grabbed = minuteAt(event);
    schedule.begin(event, row.page.id, (at) => {
      const day = dayAt(at);
      const minutes = clamp(snap(minuteAt(at) - grabbed), -slot.from, DAY_MINUTES - slot.to);
      return day === null ? null : moveDate(value, daysBetween(value.start, day), minutes);
    });
  };
  const startResize = (slot: Slot<DatedRow>, edge: 'start' | 'end') => {
    const { row, value } = slot.item;
    const day = dayOf(value.start);
    const shown = { ...value, end: atMinute(day, slot.to) };
    return (event: PointerEvent<HTMLElement>) =>
      schedule.begin(event, row.page.id, (at) => {
        const minute = snap(minuteAt(at));
        const to =
          edge === 'start'
            ? clamp(minute, 0, slot.to - STEP)
            : clamp(minute, slot.from + STEP, DAY_MINUTES);
        return resizeDate(shown, edge, atMinute(day, to));
      });
  };

  return (
    <div
      ref={scroller}
      tabIndex={0}
      role="region"
      aria-label="Hours"
      className="focus-visible:ring-ring h-[600px] overflow-y-auto border-b outline-none [scrollbar-width:none] focus-visible:ring-2"
    >
      <div ref={grid} className="relative flex pl-12" style={{ height: 24 * HOUR }}>
        <div aria-hidden className="text-muted-foreground absolute inset-y-0 left-0 w-10 text-xs">
          {HOURS.slice(1).map((hour) => (
            <span
              key={hour}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: hour * HOUR }}
            >
              {formatHour(hour)}
            </span>
          ))}
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 left-12 z-[1]">
          {HOURS.slice(1).map((hour) => (
            <div key={hour} className="absolute inset-x-0 border-t" style={{ top: hour * HOUR }} />
          ))}
        </div>
        <div className="flex min-w-0 flex-1 border-l">
          {days.map((day) => (
            <div
              key={day}
              data-day={day}
              className={cn('relative min-w-0 flex-1 border-r', isWeekend(day) && 'bg-sidebar')}
              onClick={(event) => {
                if (!onAdd || event.target !== event.currentTarget) return;
                const half = Math.floor(minuteAt(event) / 30) * 30;
                const minute = clamp(half, 0, DAY_MINUTES - 60);
                onAdd({ start: atMinute(day, minute), end: atMinute(day, minute + 60) });
              }}
            >
              {day === dayOf(now) && (
                <div
                  className="border-today before:bg-today pointer-events-none absolute inset-x-0 z-10 border-t before:absolute before:-top-1 before:-left-1 before:size-2 before:rounded-full"
                  style={{ top: toPixels(minutesOf(now)) }}
                />
              )}
              {layoutDay(items.filter(({ value }) => dayOf(value.start) === day)).map((slot) => {
                const { row, value } = slot.item;
                const canMove = schedule.canMove(row);
                return (
                  <div
                    key={row.page.id}
                    className="absolute z-[2] pr-1"
                    style={{
                      top: toPixels(slot.from),
                      height: toPixels(slot.to - slot.from) - 1,
                      left: `${(slot.column / slot.columns) * 100}%`,
                      width: `${100 / slot.columns}%`,
                    }}
                  >
                    <CalendarItem
                      row={row}
                      isDragged={schedule.draggedId === row.page.id}
                      onDragStart={canMove ? startMove(slot) : undefined}
                      className="h-full rounded-md [&>button]:min-h-0"
                      handles={
                        canMove &&
                        (['start', 'end'] as const).map((edge) => (
                          <span
                            key={edge}
                            aria-hidden
                            data-edge={edge}
                            className={cn(
                              'absolute inset-x-0 z-10 h-1.5 cursor-ns-resize',
                              edge === 'start' ? 'top-0' : 'bottom-0',
                            )}
                            onPointerDown={startResize(slot, edge)}
                          />
                        ))
                      }
                      {...actions}
                    >
                      <span className="flex max-h-full min-w-0 flex-col">
                        <DatedContent row={row} />
                        <span className="text-muted-foreground truncate text-xs">
                          {schedule.property && formatTimes(value, schedule.property)}
                        </span>
                      </span>
                    </CalendarItem>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
