import { describe, expect, it } from 'vitest';
import { daysOfWeek, firstWeekOf, isTimed, layoutDay, layoutWeek, titleMonth } from './layout';

const item = (id: string, start: string, end: string | null = null) => ({
  id,
  value: { start, end },
});
const WEEK = daysOfWeek('2026-12-28', true);
const places = (items: ReturnType<typeof item>[], days = WEEK) =>
  layoutWeek(items, days).map((s) => [s.item.id, s.column, s.span, s.lane]);

describe('layoutWeek', () => {
  it('oraliq haftalarga boʻlinadi, faqat haqiqiy chetlari belgilanadi', () => {
    const long = item('a', '2026-12-26', '2027-01-06');
    const parts = ['2026-12-21', '2026-12-28', '2027-01-04'].map(
      (monday) => layoutWeek([long], daysOfWeek(monday, true))[0]!,
    );
    expect(parts.map((p) => [p.column, p.span, p.isStart, p.isEnd])).toEqual([
      [5, 2, true, false],
      [0, 7, false, false],
      [0, 3, false, true],
    ]);
  });

  it('bir kundagi kartalar ustma-ust tushmaydi, boʻsh joy qayta ishlatiladi', () => {
    expect(
      places([
        item('short', '2026-12-29'),
        item('long', '2026-12-28', '2026-12-30'),
        item('timed', '2026-12-29T09:00'),
        item('later', '2026-12-31'),
      ]),
    ).toEqual([
      ['long', 0, 3, 0],
      ['short', 1, 1, 1],
      ['timed', 1, 1, 2],
      ['later', 3, 1, 0],
    ]);
  });

  it('dam olish kunlari yashirin: faqat ularda turgani chiqmaydi, juma cheti ochiq qoladi', () => {
    const days = daysOfWeek('2026-12-28', false);
    expect(places([item('sat', '2027-01-02')], days)).toEqual([]);
    expect(layoutWeek([item('x', '2027-01-01', '2027-01-02')], days)[0]).toMatchObject({
      column: 4,
      span: 1,
      isEnd: false,
    });
  });
});

describe('oy sarlavhasi', () => {
  it('oyning birinchi haftasi', () => {
    expect(firstWeekOf('2027-01-01', true)).toBe('2026-12-28');
    expect(firstWeekOf('2026-08-01', true)).toBe('2026-07-27'); // shanba
    expect(firstWeekOf('2026-08-01', false)).toBe('2026-08-03');
  });

  it('tepadagi haftada oy boshlansa oʻsha oy, aks holda koʻpchilik', () => {
    const weeks = ['2026-12-28', '2027-01-04', '2027-01-11'];
    expect(titleMonth(weeks, true, true)).toBe('2027-01-01');
    expect(titleMonth(['2026-12-14', '2026-12-21', '2027-01-04'], true, true)).toBe('2026-12-01');
    expect(titleMonth(['2026-08-03', '2026-08-10'], true, false)).toBe('2026-08-01');
  });
});

describe('layoutDay', () => {
  it('kesishganlar yonma-yon, qolganlari toʻliq kenglikda', () => {
    const slots = layoutDay([
      item('a', '2026-12-28T09:00', '2026-12-28T11:00'),
      item('b', '2026-12-28T10:00'),
      item('c', '2026-12-28T11:00', '2026-12-28T11:30'),
      item('d', '2026-12-28T12:00'),
    ]);
    expect(slots.map((s) => [s.item.id, s.column, s.columns])).toEqual([
      ['a', 0, 2],
      ['b', 1, 2],
      ['c', 0, 1],
      ['d', 0, 1],
    ]);
  });

  it('yarim tunda tugagani shu kunda qoladi, undan oshgani butun kunlikka chiqadi', () => {
    expect(isTimed({ start: '2026-12-31T23:00', end: '2027-01-01T00:00' })).toBe(true);
    expect(isTimed({ start: '2026-12-31T23:00', end: '2027-01-01T00:30' })).toBe(false);
    expect(isTimed({ start: '2026-12-31', end: null })).toBe(false);
    expect(layoutDay([item('n', '2026-12-31T23:00', '2027-01-01T00:00')])[0]).toMatchObject({
      from: 1380,
      to: 1440,
    });
  });
});
