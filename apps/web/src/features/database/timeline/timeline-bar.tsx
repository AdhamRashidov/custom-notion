'use client';

import type { DateValue } from '@nova/shared';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { type MouseEvent, type PointerEvent, useState } from 'react';
import { pageTitle } from '@/features/pages/page-tree';
import { cn } from '@/lib/utils';
import { lastDay } from '../calendar/layout';
import { EdgeHandle } from '../calendar/week-row';
import { DatedContent } from '../dated-content';
import { moveDate, resizeDate } from '../date-move';
import { addDays, dayOf, daysBetween } from '../dates';
import type { Row } from '../rows';
import type { Schedule } from '../use-schedule';
import type { TimelineAxis } from './use-timeline-scroll';

type Props = {
  row: Row;
  schedule: Schedule;
  axis: TimelineAxis;
  dayWidth: number;
  tableWidth: number;
  isOpen: boolean;
  onOpen: () => void;
  onHover: (isOver: boolean) => void;
};

/** Qatorning vaqt o'qidagi qismi: kartasi yoki sana qo'yish uchun bo'sh joy. */
export function TimelineTrack(props: Props) {
  const value = props.schedule.valueOf(props.row);
  return value ? <Bar {...props} value={value} /> : <EmptyTrack {...props} />;
}

function Bar({
  row,
  value,
  schedule,
  axis,
  dayWidth,
  tableWidth,
  isOpen,
  onOpen,
  onHover,
}: Props & { value: DateValue }) {
  const { id } = row.page;
  const canMove = schedule.canMove(row);
  const [first, last] = [dayOf(value.start), lastDay(value)];
  const left = axis.xOf(first);
  const width = axis.xOf(last) + dayWidth - left;
  const { left: from } = axis.viewport;
  const isBefore = left + width <= from;
  const isAfter = left >= from + axis.area;

  /** Karta ushlangan kunidan nechta kunga surilgani. */
  const drag =
    (change: (days: number) => DateValue) =>
    (event: PointerEvent<HTMLElement>): void => {
      const grabbed = axis.dayAt(event.clientX);
      schedule.begin(event, id, (at) => change(daysBetween(grabbed, axis.dayAt(at.clientX))));
    };

  const jump = (isBefore || isAfter) && axis.area > 0 && (
    <button
      type="button"
      aria-label={`Scroll to ${pageTitle(row.page)}`}
      className="bg-muted-foreground/60 hover:bg-muted-foreground text-background focus-visible:ring-ring sticky z-10 mt-[9px] grid size-4 shrink-0 place-items-center rounded-sm outline-none focus-visible:ring-2"
      style={{ left: isBefore ? tableWidth + 6 : axis.viewport.width - 22, marginRight: -16 }}
      onClick={() => axis.scrollToDay(first)}
    >
      {isBefore ? <ArrowLeft className="size-3" /> : <ArrowRight className="size-3" />}
    </button>
  );

  return (
    <>
      {jump}
      <div className="relative shrink-0" style={{ width: axis.width }}>
        <div
          data-item={id}
          className="absolute top-0 h-[34px] select-none"
          style={{ left: left + 1, width: width - 2 }}
          onPointerEnter={() => onHover(true)}
          onPointerLeave={() => onHover(false)}
        >
          <button
            type="button"
            aria-label={`Open ${pageTitle(row.page)}`}
            className={cn(
              'bg-popover ring-foreground/10 hover:bg-secondary focus-visible:ring-ring absolute inset-0 flex items-center rounded-md text-left shadow-xs ring-1 outline-none focus-visible:ring-2',
              isOpen && 'bg-secondary',
              schedule.draggedId === id && 'cursor-grabbing shadow-md',
            )}
            onClick={onOpen}
            onPointerDown={canMove ? drag((days) => moveDate(value, days)) : undefined}
          >
            <span
              className="sticky w-max shrink-0 px-2 whitespace-nowrap"
              style={{ left: tableWidth }}
            >
              <DatedContent row={row} isInline />
            </span>
          </button>
          {canMove && (
            <>
              <EdgeHandle
                edge="start"
                onPointerDown={drag((days) => resizeDate(value, 'start', addDays(first, days)))}
              />
              <EdgeHandle
                edge="end"
                onPointerDown={drag((days) => resizeDate(value, 'end', addDays(last, days)))}
              />
            </>
          )}
        </div>
      </div>
    </>
  );
}

const rangeOf = (a: string, b: string): DateValue => {
  const [start, end] = a < b ? [a, b] : [b, a];
  return { start, end: start === end ? null : end };
};

function EmptyTrack({ row, schedule, axis, dayWidth }: Props) {
  const { id } = row.page;
  if (!schedule.canMove(row)) return null;
  return (
    <ClickableTrack
      axis={axis}
      dayWidth={dayWidth}
      label={pageTitle(row.page)}
      onPick={(day) => schedule.setDate(id, { start: day, end: null })}
      onPointerDown={(event) => {
        const from = axis.dayAt(event.clientX);
        schedule.begin(event, id, (at) => rangeOf(from, axis.dayAt(at.clientX)));
      }}
    />
  );
}

type TrackProps = {
  axis: TimelineAxis;
  dayWidth: number;
  /** Ko'rsatkich ostida chiqadigan karta soyasidagi yozuv */
  label: string;
  onPick: (day: string) => void;
  onPointerDown?: (event: PointerEvent<HTMLElement>) => void;
};

/** Bo'sh qator: ustiga borilganda karta soyasi, bosilsa shu kun. Klaviaturada sana sahifada qo'yiladi. */
export function ClickableTrack({ axis, dayWidth, label, onPick, onPointerDown }: TrackProps) {
  const [day, setDay] = useState<string | null>(null);
  const follow = (event: MouseEvent) => setDay(axis.dayAt(event.clientX));
  return (
    <div
      data-track
      className="relative shrink-0 cursor-pointer select-none"
      style={{ width: axis.width }}
      onMouseMove={follow}
      onMouseLeave={() => setDay(null)}
      onPointerDown={onPointerDown}
      onClick={(event) => onPick(axis.dayAt(event.clientX))}
    >
      {day && (
        <span
          aria-hidden
          className="bg-popover ring-foreground/10 text-muted-foreground pointer-events-none absolute top-0 flex h-[34px] items-center rounded-md px-2 text-sm whitespace-nowrap opacity-70 ring-1"
          style={{ left: axis.xOf(day) + 1, width: dayWidth - 2 }}
        >
          {label}
        </span>
      )}
    </div>
  );
}
