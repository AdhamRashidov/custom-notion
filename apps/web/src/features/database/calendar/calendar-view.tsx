'use client';

import type { DateValue } from '@nova/shared';
import { useIsMobile } from '@/features/sidebar/use-is-mobile';
import { useDatabaseContext } from '../database-context';
import type { LayoutProps } from '../layouts';
import { type DatedRow, type Schedule, useSchedule } from '../use-schedule';
import type { CalendarActions } from './calendar-item';
import { CompactView } from './compact-view';
import { MonthView } from './month-view';
import { UndatedList } from './undated-list';
import { WeekView } from './week-view';

/** Oy, hafta va telefon ko'rinishlari bir xil ma'lumot oladi. */
export type RangeProps = CalendarActions & {
  dated: DatedRow[];
  today: string;
  schedule: Schedule;
  /** Shu sanaga yangi sahifa; qo'shib bo'lmasa berilmaydi */
  onAdd?: (date: DateValue) => void;
};

export function CalendarView({ rows, today, openRowId, onOpenRow, onAddRow }: LayoutProps) {
  const { view } = useDatabaseContext();
  const isMobile = useIsMobile();
  const schedule = useSchedule(rows);
  const { dated, valuesOn } = schedule;
  const actions = { openRowId, onOpenRow };
  const Range = isMobile ? CompactView : view.calendarRange === 'week' ? WeekView : MonthView;
  return (
    <Range
      dated={dated}
      today={today}
      schedule={schedule}
      onAdd={
        onAddRow && valuesOn
          ? (date) => onAddRow({ values: valuesOn(date), open: true })
          : undefined
      }
      {...actions}
    >
      <UndatedList schedule={schedule} {...actions} />
    </Range>
  );
}
