import type { DateValue } from '@nova/shared';
import { minutesOf } from '../date-move';
import { addDays, dayOf, daysBetween, hasTime, monthStart, weekStart } from '../dates';

type Dated = { value: DateValue };

export const lastDay = ({ start, end }: DateValue): string => dayOf(end ?? start);

/** Dushanbadan boshlab ko'rinadigan kunlar. */
export const daysOfWeek = (monday: string, showWeekends: boolean): string[] =>
  Array.from({ length: showWeekends ? 7 : 5 }, (_, index) => addDays(monday, index));

/** Oyning birinchi ko'rinadigan kuni turgan hafta. Dam olish kunlari yashirin bo'lsa u keyingisi bo'lishi mumkin. */
export function firstWeekOf(month: string, showWeekends: boolean): string {
  const week = weekStart(month);
  return showWeekends || daysBetween(week, month) < 5 ? week : addDays(week, 7);
}

/** Sarlavhadagi oy: tepadagi haftada yangi oy boshlansa o'sha, aks holda ko'p hafta egallagani. */
export function titleMonth(visibleWeeks: string[], isAligned: boolean, showWeekends: boolean) {
  const monthOf = (week: string) => monthStart(addDays(week, 3));
  const [first = ''] = visibleWeeks;
  const lastShown = monthStart(addDays(first, showWeekends ? 6 : 4));
  if (isAligned && firstWeekOf(lastShown, showWeekends) === first) return lastShown;
  const counts = new Map<string, number>();
  for (const month of visibleWeeks.map(monthOf)) counts.set(month, (counts.get(month) ?? 0) + 1);
  return [...counts].reduce((best, next) => (next[1] > best[1] ? next : best))[0];
}

export type Segment<T> = {
  item: T;
  column: number;
  span: number;
  lane: number;
  /** Haqiqiy boshi va oxiri shu haftada: chetlari yumaloq va cho'ziladigan */
  isStart: boolean;
  isEnd: boolean;
};

/** Haftadagi kartalar: uzuni tepada, bir kundagilari ustma-ust tushmaydi. */
export function layoutWeek<T extends Dated>(items: T[], days: string[]): Segment<T>[] {
  const [first, last] = [days[0]!, days.at(-1)!];
  const lanes: number[] = []; // har qatorda oxirgi band ustun
  return items
    .filter(({ value }) => dayOf(value.start) <= last && lastDay(value) >= first)
    .map((item) => ({ item, from: dayOf(item.value.start), to: lastDay(item.value) }))
    .sort(
      (a, b) =>
        a.from.localeCompare(b.from) ||
        b.to.localeCompare(a.to) ||
        a.item.value.start.localeCompare(b.item.value.start),
    )
    .map(({ item, from, to }) => {
      const column = Math.max(0, daysBetween(first, from));
      const end = Math.min(days.length - 1, daysBetween(first, to));
      const free = lanes.findIndex((busyUntil) => busyUntil < column);
      const lane = free === -1 ? lanes.length : free;
      lanes[lane] = end;
      const span = end - column + 1;
      return { item, column, span, lane, isStart: from >= first, isEnd: to <= last };
    });
}

const DEFAULT_MINUTES = 60;
const MIN_MINUTES = 15;

/** Soatlar to'rida turadigan sana: vaqti bor va bir kundan oshmaydi. */
export const isTimed = ({ start, end }: DateValue): boolean =>
  hasTime(start) && (!end || end <= `${addDays(dayOf(start), 1)}T00:00`);

/** Tugashi yo'q sana bir soatlik ko'rinadi. */
export function minutesRange({ start, end }: DateValue): [from: number, to: number] {
  const from = minutesOf(start);
  const length = end ? daysBetween(start, end) * 1440 + minutesOf(end) - from : DEFAULT_MINUTES;
  return [from, Math.min(1440, from + Math.max(MIN_MINUTES, length))];
}

export type Slot<T> = { item: T; from: number; to: number; column: number; columns: number };

/** Bir kundagi vaqtli kartalar: vaqti kesishganlari yonma-yon turadi. */
export function layoutDay<T extends Dated>(items: T[]): Slot<T>[] {
  const slots: Slot<T>[] = [];
  let cluster: Slot<T>[] = [];
  const close = () => {
    const columns = Math.max(0, ...cluster.map((slot) => slot.column + 1));
    slots.push(...cluster.map((slot) => ({ ...slot, columns })));
    cluster = [];
  };
  const sorted = items
    .map((item) => ({ item, range: minutesRange(item.value) }))
    .sort((a, b) => a.range[0] - b.range[0] || b.range[1] - a.range[1]);
  for (const { item, range } of sorted) {
    const [from, to] = range;
    if (cluster.every((slot) => slot.to <= from)) close();
    const busy = new Set(cluster.filter((slot) => slot.to > from).map((slot) => slot.column));
    let column = 0;
    while (busy.has(column)) column += 1;
    cluster.push({ item, from, to, column, columns: 1 });
  }
  close();
  return slots;
}
