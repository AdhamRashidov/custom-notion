'use client';

import type { ReactNode } from 'react';
import { DateNav } from '../date-nav';
import { formatMonth, formatWeekday } from '../dates';

type Props = {
  month: string;
  unit: string;
  onGo: (step: -1 | 0 | 1) => void;
  days: string[];
  /** "No date" ro'yxati */
  children?: ReactNode;
  className?: string;
};

export function CalendarHeader({ month, unit, onGo, days, children, className }: Props) {
  return (
    <div className="bg-background sticky top-0 z-20" data-calendar-header>
      <div className="flex h-10 items-center gap-1">
        <h2 aria-live="polite" className="flex-1 truncate pl-2 text-sm font-semibold">
          {formatMonth(month)}
        </h2>
        {children}
        <DateNav unit={unit} onGo={onGo} />
      </div>
      <div
        aria-hidden
        className={`text-muted-foreground grid border-b pb-1 text-center text-xs ${className ?? ''}`}
        style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
      >
        {days.map((day) => (
          <span key={day}>{formatWeekday(day)}</span>
        ))}
      </div>
    </div>
  );
}
