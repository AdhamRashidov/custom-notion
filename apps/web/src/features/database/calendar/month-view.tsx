'use client';

import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { scrollParent } from '@/lib/scroll-parent';
import { useDatabaseContext } from '../database-context';
import { addDays, monthStart, weekStart } from '../dates';
import { CalendarHeader } from './calendar-header';
import type { RangeProps } from './calendar-view';
import { daysOfWeek, firstWeekOf, titleMonth } from './layout';
import { WeekRow } from './week-row';

const WEEKS = 12;
const LOAD_AHEAD = 800;

type Weeks = { first: string; last: string };

const weeksBetween = ({ first, last }: Weeks): string[] => {
  const weeks: string[] = [];
  for (let week = first; week <= last; week = addDays(week, 7)) weeks.push(week);
  return weeks;
};

/**
 * Sahifaning o'zida to'xtovsiz aylanadigan haftalar: bugungi hafta tepada, pastga cheksiz.
 * Oldingi oylar "‹" bilan ochiladi: tepada sahifaning sarlavhasi turadi.
 */
export function MonthView({
  dated,
  today,
  children,
  ...week
}: RangeProps & { children: ReactNode }) {
  const { view } = useDatabaseContext();
  const { showWeekends } = view;
  const root = useRef<HTMLDivElement>(null);
  const [weeks, setWeeks] = useState<Weeks>(() => {
    const first = weekStart(today);
    return { first, last: addDays(first, 7 * WEEKS) };
  });
  const [month, setMonth] = useState(() => titleMonth([weekStart(today)], true, showWeekends));

  /** Aylanadigan oyna, sarlavha ostidagi chegara va haftalar. */
  const measure = () => {
    const scroller = scrollParent(root.current!);
    const header = root.current!.querySelector<HTMLElement>('[data-calendar-header]')!;
    const top = scroller.getBoundingClientRect().top + header.offsetHeight;
    return { scroller, top, rows: [...root.current!.querySelectorAll<HTMLElement>('[data-week]')] };
  };

  /** Sarlavha aylantirishga ergashadi, oxiriga yaqinlashganda yangi haftalar qo'shiladi. */
  const follow = () => {
    const { scroller, top, rows } = measure();
    const bottom = scroller.getBoundingClientRect().bottom;
    const visible = rows
      .map((row) => ({ week: row.dataset.week!, box: row.getBoundingClientRect() }))
      .filter(({ box }) => box.bottom > top + 8 && box.top < bottom);
    if (!visible[0]) return;
    const isAligned = visible[0].box.top >= top - 8;
    setMonth(
      titleMonth(
        visible.map(({ week }) => week),
        isAligned,
        showWeekends,
      ),
    );
    if (rows.at(-1)!.getBoundingClientRect().bottom < bottom + LOAD_AHEAD) {
      setWeeks(({ first, last }) => ({ first, last: addDays(last, 7 * WEEKS) }));
    }
  };
  const onScroll = useEffectEvent(follow);
  useEffect(() => {
    const scroller = scrollParent(root.current!);
    const listener = () => onScroll();
    listener();
    scroller.addEventListener('scroll', listener, { passive: true });
    window.addEventListener('resize', listener);
    return () => {
      scroller.removeEventListener('scroll', listener);
      window.removeEventListener('resize', listener);
    };
  }, []);

  const go = (step: -1 | 0 | 1) => {
    const target = step ? firstWeekOf(monthStart(month, step), showWeekends) : weekStart(today);
    flushSync(() =>
      setWeeks(({ first, last }) => {
        const needed = addDays(target, 7 * WEEKS);
        return { first: target < first ? target : first, last: needed > last ? needed : last };
      }),
    );
    const { scroller, top, rows } = measure();
    const row = rows.find(({ dataset }) => dataset.week === target)!;
    scroller.scrollTop += row.getBoundingClientRect().top - top;
    follow(); // joyi o'zgarmasa `scroll` hodisasi bo'lmaydi
  };

  return (
    // Tepaga hafta qo'shilganda brauzer aylantirishni o'zicha tuzatmasin: joyni `go` hisoblaydi
    <div ref={root} className="[overflow-anchor:none]">
      <CalendarHeader
        month={month}
        unit="month"
        onGo={go}
        days={daysOfWeek(weekStart(today), showWeekends)}
      >
        {children}
      </CalendarHeader>
      <div className="border-l">
        {weeksBetween(weeks).map((monday) => (
          <WeekRow
            key={monday}
            days={daysOfWeek(monday, showWeekends)}
            items={dated}
            today={today}
            month={month}
            {...week}
          />
        ))}
      </div>
    </div>
  );
}
