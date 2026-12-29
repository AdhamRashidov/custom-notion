import type { DateValue } from '@nova/shared';
import { addDays, dayOf, hasTime } from './dates';
import { keepReminder } from './reminders';

export const DAY_MINUTES = 24 * 60;

export const minutesOf = (date: string): number =>
  hasTime(date) ? Number(date.slice(11, 13)) * 60 + Number(date.slice(14, 16)) : 0;

/** Kun boshidan `minutes` o'tgandagi vaqt; 1440 ertangi yarim tun. */
export function atMinute(day: string, minutes: number): string {
  const extraDays = Math.floor(minutes / DAY_MINUTES);
  const rest = minutes - extraDays * DAY_MINUTES;
  const clock = [Math.floor(rest / 60), rest % 60].map((part) => String(part).padStart(2, '0'));
  return `${addDays(day, extraDays)}T${clock.join(':')}`;
}

/** Soat matn sifatida suriladi: yozgi vaqtga o'tish kunida ham 02:30 o'zi bo'lib qoladi. */
const shift = (date: string, days: number, minutes: number): string =>
  hasTime(date)
    ? atMinute(addDays(dayOf(date), days), minutesOf(date) + minutes)
    : addDays(date, days);

/** Davomiyligi va soati o'zgarmaydi. `minutes` faqat vaqtli sanaga ta'sir qiladi. */
export function moveDate(value: DateValue, days: number, minutes = 0): DateValue {
  const { start, end } = value;
  return keepReminder({
    ...value,
    start: shift(start, days, minutes),
    end: end && shift(end, days, minutes),
  });
}

/**
 * Bir chetini `to` ga suradi, ikkinchisidan o'tib ketmaydi. `to` faqat kun bo'lsa shu chetning
 * soati saqlanadi.
 */
export function resizeDate(value: DateValue, edge: 'start' | 'end', to: string): DateValue {
  const last = value.end ?? value.start;
  const moved = edge === 'start' ? value.start : last;
  const target = hasTime(moved) && !hasTime(to) ? to + moved.slice(10) : to;
  const start = edge === 'end' ? value.start : target < last ? target : last;
  const end = edge === 'start' ? last : target > start ? target : start;
  return keepReminder({ ...value, start, end: end === start ? null : end });
}
