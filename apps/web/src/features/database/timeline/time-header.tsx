import type { DateValue } from '@nova/shared';
import { cn } from '@/lib/utils';
import { lastDay } from '../calendar/layout';
import { addDays, dayOf, daysBetween, formatMonth, formatMonthName } from '../dates';
import { hasNumber, monthsBetween } from './scales';
import type { TimelineAxis } from './use-timeline-scroll';

type Props = {
  days: string[];
  today: string;
  axis: TimelineAxis;
  dayWidth: number;
  /** Oy nomi yopishib turadigan joy: jadval yoki "»" tugmasidan keyin */
  labelLeft: number;
  tableWidth: number;
  /** Ustida turilgan yoki surilayotgan kartaning kunlari belgilanadi */
  marked: DateValue | undefined;
};

export function TimeHeader({ days, today, axis, dayWidth, labelLeft, tableWidth, marked }: Props) {
  const months = monthsBetween(days[0]!, days.at(-1)!);
  // Yil faqat yopishib turgan (chapdagi) oyda yoziladi
  const labelDay = addDays(axis.firstDay, Math.ceil((labelLeft - tableWidth) / dayWidth));
  const currentMonth = labelDay.slice(0, 7);
  return (
    <div className="relative shrink-0" style={{ width: axis.width }}>
      {months.map((month, index) => {
        const next = months[index + 1];
        const left = axis.xOf(month);
        return (
          <div
            key={month}
            className="absolute top-0 h-8"
            style={{ left, width: next ? axis.xOf(next) - left : days.length * dayWidth }}
          >
            <span
              className="sticky inline-block px-1 text-sm leading-8 font-semibold whitespace-nowrap"
              style={{ left: labelLeft }}
            >
              {month.startsWith(currentMonth) ? formatMonth(month) : formatMonthName(month)}
            </span>
          </div>
        );
      })}
      {marked && (
        <div
          data-marked-range
          className="bg-secondary absolute top-8 h-6 rounded-full"
          style={{
            left: axis.xOf(dayOf(marked.start)),
            width: axis.xOf(lastDay(marked)) - axis.xOf(dayOf(marked.start)) + dayWidth,
          }}
        />
      )}
      {days.map((day) => {
        const isToday = day === today;
        const isCovered = !isToday && Math.abs(daysBetween(day, today)) * dayWidth < 20;
        if (isCovered || !(isToday || hasNumber(day, dayWidth))) return null;
        return (
          <time
            key={day}
            dateTime={day}
            aria-current={isToday ? 'date' : undefined}
            className="text-muted-foreground absolute top-8 flex h-6 items-center justify-center text-xs"
            style={{ left: axis.xOf(day), width: dayWidth }}
          >
            <span
              className={cn(
                'grid h-5 min-w-5 shrink-0 place-items-center rounded-full',
                isToday && 'bg-today text-today-foreground',
              )}
            >
              {Number(day.slice(8))}
            </span>
          </time>
        );
      })}
    </div>
  );
}
