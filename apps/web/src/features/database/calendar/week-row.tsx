'use client';

import type { DateValue } from '@nova/shared';
import { Plus } from 'lucide-react';
import type { PointerEvent } from 'react';
import { cn } from '@/lib/utils';
import { DatedContent } from '../dated-content';
import { moveDate, resizeDate } from '../date-move';
import { addDays, daysBetween, formatDayNumber, formatLocal, isWeekend } from '../dates';
import type { DatedRow, Schedule } from '../use-schedule';
import { type CalendarActions, CalendarItem } from './calendar-item';
import { dayAt } from './day-at';
import { layoutWeek, type Segment } from './layout';

type Props = CalendarActions & {
  days: string[];
  items: DatedRow[];
  today: string;
  /** Sarlavhadagi oy; boshqa oylarning kunlari xira. Hafta ko'rinishida yo'q */
  month?: string;
  schedule: Schedule;
  /** Berilmasa "+" ko'rinmaydi */
  onAdd?: (date: DateValue) => void;
  className?: string;
};

/** Bir hafta: orqada kunlar, ustida bir necha kunga cho'zilishi mumkin bo'lgan kartalar. */
export function WeekRow({
  days,
  items,
  today,
  month,
  schedule,
  onAdd,
  className,
  ...actions
}: Props) {
  const columns = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` };
  return (
    <section
      data-week={days[0]}
      aria-label={`Week of ${formatLocal(days[0]!)}`}
      className={cn('relative min-h-[118px]', className)}
    >
      <div className="absolute inset-0 grid" style={columns}>
        {days.map((day) => (
          <DayCell
            key={day}
            day={day}
            isToday={day === today}
            isOutside={month !== undefined && day.slice(0, 7) !== month.slice(0, 7)}
            onAdd={onAdd && (() => onAdd({ start: day, end: null }))}
          />
        ))}
      </div>
      <div
        className="pointer-events-none relative grid items-start gap-y-[3px] pt-9 pb-2"
        style={columns}
      >
        {layoutWeek(items, days).map((segment) => (
          <WeekItem
            key={segment.item.row.page.id}
            segment={segment}
            firstDay={days[0]!}
            schedule={schedule}
            {...actions}
          />
        ))}
      </div>
    </section>
  );
}

type DayProps = { day: string; isToday: boolean; isOutside: boolean; onAdd?: () => void };

function DayCell({ day, isToday, isOutside, onAdd }: DayProps) {
  return (
    <div
      data-day={day}
      className={cn('group/day relative border-r border-b', isWeekend(day) && 'bg-sidebar')}
    >
      {onAdd && (
        <button
          type="button"
          aria-label={`New page on ${formatLocal(day)}`}
          className="bg-popover ring-foreground/10 hover:bg-secondary focus-visible:ring-ring absolute top-1.5 left-1.5 grid size-6 place-items-center rounded-md opacity-0 shadow-sm ring-1 outline-none group-hover/day:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 [@media(hover:none)]:opacity-60"
          onClick={onAdd}
        >
          <Plus className="size-4" />
        </button>
      )}
      <time
        dateTime={day}
        aria-current={isToday ? 'date' : undefined}
        className={cn(
          'absolute top-1.5 right-1.5 grid h-6 min-w-6 place-items-center rounded-full text-sm',
          isOutside && 'text-muted-foreground opacity-70',
          isToday && 'bg-today text-today-foreground opacity-100',
        )}
      >
        {formatDayNumber(day)}
      </time>
    </div>
  );
}

type ItemProps = CalendarActions & {
  segment: Segment<DatedRow>;
  firstDay: string;
  schedule: Schedule;
};

function WeekItem({ segment, firstDay, schedule, ...actions }: ItemProps) {
  const { item, column, span, lane, isStart, isEnd } = segment;
  const { row, value } = item;
  const { id } = row.page;
  const canMove = schedule.canMove(row);

  const startMove = (event: PointerEvent<HTMLElement>) => {
    // Kartaning ushlangan kuni ko'rsatkich ostida qoladi
    const grabbed = dayAt(event) ?? addDays(firstDay, column);
    schedule.begin(event, id, (at) => {
      const day = dayAt(at);
      return day === null ? null : moveDate(value, daysBetween(grabbed, day));
    });
  };
  const startResize = (edge: 'start' | 'end') => (event: PointerEvent<HTMLElement>) =>
    schedule.begin(event, id, (at) => {
      const day = dayAt(at);
      return day === null ? null : resizeDate(value, edge, day);
    });

  return (
    <div
      className={cn('min-w-0', isStart && 'pl-1.5', isEnd && 'pr-1.5')}
      style={{ gridColumn: `${column + 1} / span ${span}`, gridRow: lane + 1 }}
    >
      <CalendarItem
        row={row}
        isDragged={schedule.draggedId === id}
        onDragStart={canMove ? startMove : undefined}
        className={cn(isStart && 'rounded-l-md', isEnd && 'rounded-r-md')}
        handles={
          canMove && (
            <>
              {isStart && <EdgeHandle edge="start" onPointerDown={startResize('start')} />}
              {isEnd && <EdgeHandle edge="end" onPointerDown={startResize('end')} />}
            </>
          )
        }
        {...actions}
      >
        <DatedContent row={row} />
      </CalendarItem>
    </div>
  );
}

type HandleProps = {
  edge: 'start' | 'end';
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
};

/** Klaviaturada sana sahifaning o'zida o'zgartiriladi, shuning uchun ekran o'quvchidan yashirin. */
export const EdgeHandle = ({ edge, onPointerDown }: HandleProps) => (
  <span
    aria-hidden
    data-edge={edge}
    className={cn(
      'pointer-events-auto absolute inset-y-0 z-10 w-1.5 cursor-ew-resize',
      edge === 'start' ? 'left-0' : 'right-0',
    )}
    onPointerDown={onPointerDown}
  />
);
