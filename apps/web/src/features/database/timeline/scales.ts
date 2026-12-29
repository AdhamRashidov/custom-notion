import type { ViewSettings } from '@nova/shared';
import { addDays, monthStart, parseLocal } from '../dates';

type Scale = ViewSettings['timelineScale'];

export const SCALE_OPTIONS: [scale: Scale, name: string][] = [
  ['week', 'Week'],
  ['biweek', 'Bi-week'],
  ['month', 'Month'],
  ['quarter', 'Quarter'],
  ['year', 'Year'],
];

/** Bir kunning kengligi (Month haqiqiy Notion'dan o'lchangan) va "‹ ›" suradigan kunlar. */
export const SCALES: Record<Scale, { dayWidth: number; step: number }> = {
  week: { dayWidth: 140, step: 7 },
  biweek: { dayWidth: 72, step: 14 },
  month: { dayWidth: 38, step: 30 },
  quarter: { dayWidth: 13, step: 91 },
  year: { dayWidth: 5, step: 365 },
};

/** Tor kunlarda raqamlar sig'maydi: faqat dushanbalar yoziladi. */
const MIN_NUMBERED_WIDTH = 20;
export const hasNumber = (day: string, dayWidth: number): boolean =>
  dayWidth >= MIN_NUMBERED_WIDTH || parseLocal(day).getDay() === 1;

/** Oraliqqa tegadigan oylarning birinchi kunlari. */
export function monthsBetween(first: string, last: string): string[] {
  const months: string[] = [];
  for (let month = monthStart(first); month <= last; month = monthStart(month, 1)) {
    months.push(month);
  }
  return months;
}

export const daysFrom = (first: string, count: number): string[] =>
  Array.from({ length: count }, (_, index) => addDays(first, index));
