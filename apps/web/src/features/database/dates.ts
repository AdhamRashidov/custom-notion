import type { DateValue } from '@nova/shared';

/** Hamma sanalar mahalliy va matn ko'rinishida (`2026-12-28`): taqqoslash oddiy matn taqqoslashi. */
export const toLocalDay = (date: Date): string =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');

export const toLocalMinute = (date: Date): string =>
  `${toLocalDay(date)}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

export const dayOf = (date: string): string => date.slice(0, 10);
export const hasTime = (date: string): boolean => date.length > 10;
/** Vaqtsiz sanani `Date` UTC deb o'qiydi, shuning uchun yarim tun qo'shiladi. */
export const parseLocal = (date: string): Date => new Date(hasTime(date) ? date : `${date}T00:00`);

export function addDays(day: string, days: number): string {
  const date = parseLocal(day);
  date.setDate(date.getDate() + days);
  return toLocalDay(date);
}

const DAY_FORMAT = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' });
const MINUTE_FORMAT = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeStyle: 'short' });

export const formatLocal = (date: string): string =>
  (hasTime(date) ? MINUTE_FORMAT : DAY_FORMAT).format(parseLocal(date));

export const formatDate = ({ start, end }: DateValue): string =>
  [start, end]
    .filter((date) => date !== null)
    .map(formatLocal)
    .join(' → ');

export const RELATIVE_DATES = [
  ['today', 'Today'],
  ['tomorrow', 'Tomorrow'],
  ['yesterday', 'Yesterday'],
  ['this_week', 'This week'],
  ['last_week', 'Last week'],
  ['next_week', 'Next week'],
  ['this_month', 'This month'],
  ['last_month', 'Last month'],
  ['next_month', 'Next month'],
] as const;
export type RelativeDate = (typeof RELATIVE_DATES)[number][0];

const OFFSETS = { last: -1, this: 0, next: 1 } as const;

/** Oraliqning birinchi va oxirgi kuni. Hafta dushanbadan boshlanadi. */
export function relativeRange(relative: string, today: string): [string, string] | null {
  if (relative === 'today') return [today, today];
  if (relative === 'tomorrow') return [addDays(today, 1), addDays(today, 1)];
  if (relative === 'yesterday') return [addDays(today, -1), addDays(today, -1)];
  const [which = '', unit] = relative.split('_');
  if (!(which in OFFSETS)) return null;
  const offset = OFFSETS[which as keyof typeof OFFSETS];
  const date = parseLocal(today);
  if (unit === 'week') {
    const monday = addDays(today, -((date.getDay() + 6) % 7) + offset * 7);
    return [monday, addDays(monday, 6)];
  }
  const monthStart = (shift: number) =>
    toLocalDay(new Date(date.getFullYear(), date.getMonth() + shift, 1));
  return [monthStart(offset), addDays(monthStart(offset + 1), -1)];
}
