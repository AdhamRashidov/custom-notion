import type { DateFormat, DateValue, PropertySettings, TimeFormat } from '@nova/shared';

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

const DAY_MS = 24 * 60 * 60 * 1000;
/** Yozgi vaqtga o'tishda kun 23 yoki 25 soat bo'ladi, shuning uchun yaxlitlanadi. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((parseLocal(dayOf(to)).getTime() - parseLocal(dayOf(from)).getTime()) / DAY_MS);

/** Hafta dushanbadan boshlanadi. */
export const weekStart = (day: string): string =>
  addDays(day, -((parseLocal(day).getDay() + 6) % 7));
export const isWeekend = (day: string): boolean => parseLocal(day).getDay() % 6 === 0;

export const monthStart = (day: string, shift = 0): string => {
  const date = parseLocal(day);
  return toLocalDay(new Date(date.getFullYear(), date.getMonth() + shift, 1));
};

export const DATE_FORMAT_NAMES: [format: DateFormat, name: string][] = [
  ['full', 'Full date'],
  ['short', 'Short date'],
  ['month_day', 'Month/Day/Year'],
  ['day_month', 'Day/Month/Year'],
  ['year_month', 'Year/Month/Day'],
  ['relative', 'Relative'],
];
export const TIME_FORMAT_NAMES: [format: TimeFormat, name: string][] = [
  ['12_hour', '12 hour'],
  ['24_hour', '24 hour'],
];

const LONG = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' });
const MEDIUM = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });
const WEEKDAY = new Intl.DateTimeFormat('en-US', { weekday: 'long' });
const CLOCK = new Intl.DateTimeFormat('en-US', { timeStyle: 'short' });

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-US', options);
  return (date: string): string => formatter.format(parseLocal(date));
};
/** `December 2026` */
export const formatMonth = format({ month: 'long', year: 'numeric' });
export const formatMonthName = format({ month: 'long' });
export const formatWeekday = format({ weekday: 'short' });
const formatShortDay = format({ month: 'short', day: 'numeric' });
/** Oyning birinchi kunida oy nomi ham yoziladi: `Jan 1`. */
export const formatDayNumber = (day: string): string =>
  day.endsWith('-01') ? formatShortDay(day) : String(Number(day.slice(8)));
/** `9 AM` */
export const formatHour = (hour: number): string => `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;
/** Bir haftadan uzoq sana to'liq yoziladi. */
function relativeDay(day: string, today: string): string {
  const distance = daysBetween(today, day);
  if (distance === 0) return 'Today';
  if (distance === 1) return 'Tomorrow';
  if (distance === -1) return 'Yesterday';
  if (Math.abs(distance) >= 7) return LONG.format(parseLocal(day));
  return `${distance > 0 ? 'Next' : 'Last'} ${WEEKDAY.format(parseLocal(day))}`;
}

function formatDay(day: string, format: DateFormat, now: Date): string {
  const [year, month, date] = day.split('-');
  switch (format) {
    case 'full':
      return LONG.format(parseLocal(day));
    case 'short':
      return MEDIUM.format(parseLocal(day));
    case 'month_day':
      return `${month}/${date}/${year}`;
    case 'day_month':
      return `${date}/${month}/${year}`;
    case 'year_month':
      return `${year}/${month}/${date}`;
    case 'relative':
      return relativeDay(day, toLocalDay(now));
  }
}

type Format = Pick<PropertySettings, 'dateFormat' | 'timeFormat'>;

const formatClock = (date: string, format: TimeFormat = '12_hour') =>
  format === '24_hour' ? date.slice(11) : CLOCK.format(parseLocal(date));

export function formatLocal(
  date: string,
  { dateFormat = 'full', timeFormat }: Format = {},
  now = new Date(),
): string {
  const day = formatDay(dayOf(date), dateFormat, now);
  return hasTime(date) ? `${day} ${formatClock(date, timeFormat)}` : day;
}

/** Sana qiymatining ekrandagi matni: hamma ko'rinishlar va Inbox shundan foydalanadi. */
export function formatDate({ start, end }: DateValue, format: Format = {}, now?: Date): string {
  const from = formatLocal(start, format, now);
  if (!end) return from;
  const isSameDay = hasTime(end) && dayOf(end) === dayOf(start);
  return `${from} → ${isSameDay ? formatClock(end, format.timeFormat) : formatLocal(end, format, now)}`;
}

/** Kun allaqachon ko'rinib turgan joyda faqat soati: `9:00 AM – 10:30 AM`. */
export const formatTimes = ({ start, end }: DateValue, { timeFormat }: Format): string =>
  [start, end]
    .filter((date) => date !== null)
    .map((date) => formatClock(date, timeFormat))
    .join(' – ');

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

/** Oraliqning birinchi va oxirgi kuni. */
export function relativeRange(relative: string, today: string): [string, string] | null {
  if (relative === 'today') return [today, today];
  if (relative === 'tomorrow') return [addDays(today, 1), addDays(today, 1)];
  if (relative === 'yesterday') return [addDays(today, -1), addDays(today, -1)];
  const [which = '', unit] = relative.split('_');
  if (!(which in OFFSETS)) return null;
  const offset = OFFSETS[which as keyof typeof OFFSETS];
  if (unit === 'week') {
    const monday = addDays(weekStart(today), offset * 7);
    return [monday, addDays(monday, 6)];
  }
  return [monthStart(today, offset), addDays(monthStart(today, offset + 1), -1)];
}
