import { cn } from '@/lib/utils';
import { DAY_MINUTES, minutesOf } from '../date-move';
import { dayOf, isWeekend } from '../dates';
import { useMinute } from '../use-minute';
import type { TimelineAxis } from './use-timeline-scroll';

type Props = { days: string[]; axis: TimelineAxis; dayWidth: number; tableWidth: number };

/** Qatorlar ortidagi fon: dam olish kunlari va "hozir" chizig'i. */
export function Backdrop({ days, axis, dayWidth, tableWidth }: Props) {
  const now = useMinute();
  const nowX = axis.xOf(dayOf(now)) + (minutesOf(now) / DAY_MINUTES) * dayWidth;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-y-0"
      style={{ left: tableWidth, width: axis.width }}
    >
      {days.filter(isWeekend).map((day) => (
        <div
          key={day}
          className={cn('bg-accent absolute inset-y-0', dayWidth < 10 && 'opacity-60')}
          style={{ left: axis.xOf(day), width: dayWidth }}
        />
      ))}
      <div
        data-now
        className="bg-today before:bg-today absolute inset-y-0 w-px before:absolute before:top-0 before:-left-[3px] before:size-[7px] before:rounded-full"
        style={{ left: Math.round(nowX) }}
      />
    </div>
  );
}
