import type { DateValue, Reminder } from '@nova/shared';
import { addDays, dayOf, hasTime, parseLocal } from './dates';

type Before = Reminder['before'];
type Choice = [before: Before, label: string];

const MINUTES: Partial<Record<Before, number>> = {
  '5_minutes': 5,
  '10_minutes': 10,
  '15_minutes': 15,
  '30_minutes': 30,
  '1_hour': 60,
  '2_hours': 120,
};
const DAYS: Partial<Record<Before, number>> = { '1_day': 1, '2_days': 2, '1_week': 7 };

const FOR_DAY: Choice[] = [
  ['at_time', 'On day of event (9:00 AM)'],
  ['1_day', '1 day before (9:00 AM)'],
  ['2_days', '2 days before (9:00 AM)'],
  ['1_week', '1 week before (9:00 AM)'],
];
const FOR_TIME: Choice[] = [
  ['at_time', 'At time of event'],
  ['5_minutes', '5 minutes before'],
  ['10_minutes', '10 minutes before'],
  ['15_minutes', '15 minutes before'],
  ['30_minutes', '30 minutes before'],
  ['1_hour', '1 hour before'],
  ['2_hours', '2 hours before'],
  ['1_day', '1 day before (9:00 AM)'],
  ['2_days', '2 days before (9:00 AM)'],
];

export const reminderChoices = ({ start }: DateValue): Choice[] =>
  hasTime(start) ? FOR_TIME : FOR_DAY;

/** Kunlarda o'lchanadigani sananing vaqti bo'lsa ham ertalab 9:00 da keladi. */
function remindAt(start: string, before: Before): string {
  const minutes = MINUTES[before];
  const isAtStart = hasTime(start) && (before === 'at_time' || minutes !== undefined);
  const moment = isAtStart
    ? parseLocal(start).getTime() - (minutes ?? 0) * 60_000
    : parseLocal(`${addDays(dayOf(start), -(DAYS[before] ?? 0))}T09:00`).getTime();
  return new Date(moment).toISOString();
}

export function withReminder(date: DateValue, before: Before | null): DateValue {
  const { start, end } = date;
  if (!before) return { start, end };
  return { start, end, reminder: { before, at: remindAt(start, before) } };
}

/** Sana o'zgargach eslatma ham suriladi. Yangi ko'rinishda bo'lmagan tanlov eng yaqiniga almashadi. */
export function keepReminder(date: DateValue): DateValue {
  const before = date.reminder?.before;
  if (!before) return date;
  const isOffered = reminderChoices(date).some(([choice]) => choice === before);
  return withReminder(date, isOffered ? before : before === '1_week' ? '2_days' : 'at_time');
}

/** Eslatmali sana o'tib ketadigan lahza: vaqtsizida kunning oxiri. Eslatmasizi hech qachon qizarmaydi. */
export function overdueAt({ start, end, reminder }: DateValue): number | null {
  if (!reminder) return null;
  const last = end ?? start;
  return parseLocal(hasTime(last) ? last : addDays(last, 1)).getTime();
}
