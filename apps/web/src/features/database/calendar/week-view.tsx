'use client';

import { type ReactNode, useState } from 'react';
import { useDatabaseContext } from '../database-context';
import { addDays, weekStart } from '../dates';
import { CalendarHeader } from './calendar-header';
import type { RangeProps } from './calendar-view';
import { HourGrid } from './hour-grid';
import { daysOfWeek, isTimed, titleMonth } from './layout';
import { WeekRow } from './week-row';

/** Bir hafta: butun kunliklar tepada, vaqtlilari soatlar to'rida. */
export function WeekView({
  dated,
  today,
  children,
  ...week
}: RangeProps & { children: ReactNode }) {
  const { view } = useDatabaseContext();
  const [monday, setMonday] = useState(weekStart(today));
  const days = daysOfWeek(monday, view.showWeekends);
  return (
    <>
      <CalendarHeader
        month={titleMonth([monday], false, view.showWeekends)}
        unit="week"
        onGo={(step) => setMonday(step ? addDays(monday, step * 7) : weekStart(today))}
        days={days}
        className="pl-12"
      >
        {children}
      </CalendarHeader>
      <div className="relative pl-12">
        <span className="text-muted-foreground absolute top-2 left-0 w-11 text-right text-xs whitespace-nowrap">
          All-day
        </span>
        <WeekRow
          days={days}
          items={dated.filter(({ value }) => !isTimed(value))}
          today={today}
          className="min-h-20 border-l"
          {...week}
        />
      </div>
      <HourGrid days={days} items={dated.filter(({ value }) => isTimed(value))} {...week} />
    </>
  );
}
