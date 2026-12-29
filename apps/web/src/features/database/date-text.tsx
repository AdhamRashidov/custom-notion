'use client';

import type { DateValue, Property } from '@nova/shared';
import { AlarmClock } from 'lucide-react';
import { useNow } from '@/hooks/use-now';
import { cn } from '@/lib/utils';
import { addDays, formatDate, parseLocal, toLocalDay } from './dates';
import { overdueAt } from './reminders';

type Props = { property: Property; date: DateValue; className?: string };

/** Eslatmali sana soat belgisi bilan; vaqti o'tgach shu zahoti qizaradi. */
export function DateText({ property, date, className }: Props) {
  const due = overdueAt(date);
  const midnight = parseLocal(addDays(toLocalDay(new Date()), 1)).getTime();
  const isRelative = property.dateFormat === 'relative';
  const now = useNow(isRelative ? Math.min(midnight, due ?? midnight) : due);
  const isOverdue = due !== null && due <= now.getTime();
  return (
    <span
      data-overdue={isOverdue || undefined}
      className={cn(className, isOverdue && 'text-destructive')}
    >
      {formatDate(date, property, now)}
      {date.reminder && (
        <AlarmClock aria-label="Has a reminder" className="mb-0.5 ml-1 inline size-3.5" />
      )}
    </span>
  );
}
