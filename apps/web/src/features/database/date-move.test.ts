import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { atMinute, moveDate, resizeDate } from './date-move';
import { daysBetween, weekStart } from './dates';

const zone = process.env.TZ;
beforeAll(() => void (process.env.TZ = 'America/New_York')); // 2026-03-08 da soat 02:00 → 03:00
afterAll(() => void (process.env.TZ = zone));

const range = (start: string, end: string | null = null) => ({ start, end });

describe('moveDate', () => {
  it('kun, oy va yil chegarasidan davomiyligini saqlab oʻtadi', () => {
    expect(moveDate(range('2026-12-30', '2027-01-02'), 3)).toEqual(
      range('2027-01-02', '2027-01-05'),
    );
    expect(moveDate(range('2026-12-30T22:15'), -30)).toEqual(range('2026-11-30T22:15'));
  });

  it('daqiqalar yarim tundan oʻtadi', () => {
    expect(moveDate(range('2026-12-31T23:30', '2027-01-01T00:30'), 0, 45)).toEqual(
      range('2027-01-01T00:15', '2027-01-01T01:15'),
    );
    expect(atMinute('2026-12-31', 1440)).toBe('2027-01-01T00:00');
  });

  it('yozgi vaqt kunida soat oʻzgarmaydi', () => {
    expect(moveDate(range('2026-03-07T02:30'), 1)).toEqual(range('2026-03-08T02:30'));
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
    expect(daysBetween('2026-10-31T23:00', '2026-11-02T01:00')).toBe(2);
  });

  it('eslatma mahalliy soatini saqlaydi, lahzasi esa yozgi vaqtga moslashadi', () => {
    const reminder = { before: '1_day', at: '2026-03-06T14:00:00.000Z' } as const; // 09:00 EST
    expect(moveDate({ ...range('2026-03-07'), reminder }, 3).reminder).toEqual({
      before: '1_day',
      at: '2026-03-09T13:00:00.000Z', // 09:00 EDT
    });
  });
});

describe('resizeDate', () => {
  it('bir kunlikdan oraliq yasaydi va qaytaradi', () => {
    expect(resizeDate(range('2026-12-28'), 'end', '2026-12-31')).toEqual(
      range('2026-12-28', '2026-12-31'),
    );
    expect(resizeDate(range('2026-12-28'), 'start', '2026-12-25')).toEqual(
      range('2026-12-25', '2026-12-28'),
    );
    expect(resizeDate(range('2026-12-28', '2026-12-31'), 'end', '2026-12-28')).toEqual(
      range('2026-12-28'),
    );
  });

  it('ikkinchi chetidan oʻtmaydi, soatini saqlaydi', () => {
    const value = range('2026-12-28T10:00', '2026-12-30T09:00');
    expect(resizeDate(value, 'end', '2026-12-31').end).toBe('2026-12-31T09:00');
    expect(resizeDate(value, 'end', '2026-12-01')).toEqual(range('2026-12-28T10:00'));
    expect(resizeDate(value, 'start', '2027-01-05')).toEqual(range('2026-12-30T09:00'));
    expect(resizeDate(value, 'start', '2026-12-28T11:15').start).toBe('2026-12-28T11:15');
  });

  it('eslatma faqat boshlanish bilan suriladi', () => {
    const reminder = { before: 'at_time', at: '2026-12-28T15:00:00.000Z' } as const;
    const value = { ...range('2026-12-28T10:00', '2026-12-30T10:00'), reminder };
    expect(resizeDate(value, 'end', '2027-01-02').reminder).toEqual(reminder);
    expect(resizeDate(value, 'start', '2026-12-27').reminder?.at).toBe('2026-12-27T15:00:00.000Z');
  });
});

it('hafta dushanbadan boshlanadi', () => {
  expect(weekStart('2027-01-03')).toBe('2026-12-28');
  expect(weekStart('2026-12-28')).toBe('2026-12-28');
});
