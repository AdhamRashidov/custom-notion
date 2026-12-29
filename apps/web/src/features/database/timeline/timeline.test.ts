import { defaultView, type PageDto, type Property } from '@nova/shared';
import { describe, expect, it } from 'vitest';
import { groupRows } from '../group/group';
import type { Row } from '../rows';
import { toLines, visibleSlice } from './lines';
import { hasNumber, monthsBetween } from './scales';

const select: Property = {
  id: 's',
  name: 'Tur',
  type: 'select',
  options: [
    { id: 'x', name: 'X', color: 'gray' },
    { id: 'y', name: 'Y', color: 'red' },
  ],
};
const row = (id: string, value?: string): Row => ({
  page: { id, title: id } as PageDto,
  values: value ? { s: value } : {},
});
const rows = [row('1', 'y'), row('2'), row('3', 'x')];

describe('toLines', () => {
  const { shown } = groupRows(rows, select, defaultView('timeline'), String);
  const keys = (options: { property?: Property; collapsed?: string[] }) =>
    toLines({ groups: shown, collapsed: [], canAdd: true, ...options }).map((line) => line.key);

  it('yopilgan guruhdan faqat sarlavha qoladi, "+ New" guruh qiymatini beradi', () => {
    expect(keys({ property: select, collapsed: ['x'] })).toEqual([
      'group:',
      ':2',
      'new:',
      'group:x',
      'group:y',
      'y:1',
      'new:y',
    ]);
    const lines = toLines({ groups: shown, property: select, collapsed: [], canAdd: true });
    expect(lines.at(-1)).toMatchObject({ values: { s: 'y' } });
  });

  it('guruhlanmagan boʻlsa sarlavhasiz', () => {
    const all = [{ key: '', label: '', value: null, rows }];
    const lines = toLines({ groups: all, collapsed: [''], canAdd: false });
    expect(lines.map((line) => line.key)).toEqual([':1', ':2', ':3']);
  });

  it('1000 qatordan faqat koʻrinadigani', () => {
    expect(visibleSlice(0, 700, 1000)).toEqual([0, 25]);
    expect(visibleSlice(3500, 700, 1000)).toEqual([95, 125]);
    expect(visibleSlice(0, 700, 3)).toEqual([0, 3]);
  });
});

it('oylar yil chegarasidan oʻtadi, tor kunlarda faqat dushanba yoziladi', () => {
  expect(monthsBetween('2026-11-30', '2027-01-01')).toEqual([
    '2026-11-01',
    '2026-12-01',
    '2027-01-01',
  ]);
  expect([hasNumber('2026-12-28', 13), hasNumber('2026-12-29', 13)]).toEqual([true, false]);
  expect(hasNumber('2026-12-29', 38)).toBe(true);
});
