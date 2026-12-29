import type { Reminder } from '@nova/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { formatDate, formatLocal } from './dates';
import { keepReminder, overdueAt, withReminder } from './reminders';

const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
afterEach(() => {
  process.env.TZ = ZONE;
});
const inZone = (zone: string) => {
  process.env.TZ = zone;
};
const at = (start: string, before: Reminder['before']) =>
  withReminder({ start, end: null }, before).reminder!.at;

describe('eslatma vaqti', () => {
  it.each([
    ['2026-12-30', 'at_time', '2026-12-30T04:00:00.000Z'],
    ['2026-12-30', '1_week', '2026-12-23T04:00:00.000Z'],
    ['2027-01-01', '1_day', '2026-12-31T04:00:00.000Z'],
    ['2026-12-30T00:10', 'at_time', '2026-12-29T19:10:00.000Z'],
    ['2026-12-30T00:10', '30_minutes', '2026-12-29T18:40:00.000Z'],
    ['2026-12-30T15:00', '2_hours', '2026-12-30T08:00:00.000Z'],
    ['2026-12-30T15:00', '2_days', '2026-12-28T04:00:00.000Z'],
  ] as const)('Toshkentda %s, %s', (start, before, expected) => {
    inZone('Asia/Tashkent');
    expect(at(start, before)).toBe(expected);
  });
  it('soat surilgan kunda ham mahalliy 9:00', () => {
    inZone('America/New_York');
    expect(at('2027-03-13', 'at_time')).toBe('2027-03-13T14:00:00.000Z');
    expect(at('2027-03-14', 'at_time')).toBe('2027-03-14T13:00:00.000Z');
    expect(at('2027-03-15', '2_days')).toBe('2027-03-13T14:00:00.000Z');
  });
  it('sana yoki vaqti almashsa qayta hisoblanadi, mos kelmagan tanlov almashadi', () => {
    inZone('UTC');
    const timed = withReminder({ start: '2026-12-30T10:00', end: null }, '5_minutes');
    expect(keepReminder({ ...timed, start: '2026-12-31T10:00' }).reminder).toEqual({
      before: '5_minutes',
      at: '2026-12-31T09:55:00.000Z',
    });
    expect(keepReminder({ ...timed, start: '2026-12-30' }).reminder).toEqual({
      before: 'at_time',
      at: '2026-12-30T09:00:00.000Z',
    });
    const week = withReminder({ start: '2026-12-30', end: null }, '1_week');
    expect(keepReminder({ ...week, start: '2026-12-30T10:00' }).reminder?.before).toBe('2_days');
    expect(withReminder(week, null)).toEqual({ start: '2026-12-30', end: null });
  });
});

describe('muddat o`tishi', () => {
  const moment = (iso: string) => Date.parse(iso);
  it('vaqtli sana o`sha daqiqada, vaqtsizi kun tugagach, oraliq oxirida', () => {
    inZone('Asia/Tashkent');
    const overdue = (start: string, end: string | null = null) =>
      overdueAt(withReminder({ start, end }, 'at_time'));
    expect(overdue('2026-12-29T10:00')).toBe(moment('2026-12-29T05:00:00Z'));
    expect(overdue('2026-12-29')).toBe(moment('2026-12-29T19:00:00Z'));
    expect(overdue('2026-12-29', '2026-12-31')).toBe(moment('2026-12-31T19:00:00Z'));
    expect(overdueAt({ start: '2020-01-01', end: null })).toBeNull();
  });
});

describe('sana formati', () => {
  const now = new Date(2026, 11, 29, 23, 30);
  const DATE = '2027-01-05T09:00';
  it.each([
    ['full', 'January 5, 2027 9:00 AM'],
    ['short', 'Jan 5, 2027 9:00 AM'],
    ['month_day', '01/05/2027 9:00 AM'],
    ['day_month', '05/01/2027 9:00 AM'],
    ['year_month', '2027/01/05 9:00 AM'],
    ['relative', 'January 5, 2027 9:00 AM'],
  ] as const)('%s', (dateFormat, expected) => {
    expect(formatLocal(DATE, { dateFormat }, now)).toBe(expected);
  });
  it.each([
    ['2026-12-29', 'Today'],
    ['2026-12-30T00:05', 'Tomorrow 00:05'],
    ['2026-12-28', 'Yesterday'],
    ['2027-01-01', 'Next Friday'],
    ['2026-12-25', 'Last Friday'],
    ['2026-12-22', 'December 22, 2026'],
  ])('nisbiy: %s', (date, expected) => {
    const format = { dateFormat: 'relative', timeFormat: '24_hour' } as const;
    expect(formatLocal(date, format, now)).toBe(expected);
  });
  it('bir kunlik oraliqda kun takrorlanmaydi', () => {
    expect(formatDate({ start: DATE, end: '2027-01-05T10:30' })).toBe(
      'January 5, 2027 9:00 AM → 10:30 AM',
    );
    expect(formatDate({ start: '2027-01-05', end: '2027-01-05' })).toBe(
      'January 5, 2027 → January 5, 2027',
    );
  });
});
