import {
  CALCULATIONS,
  type PageDto,
  PROPERTY_TYPES,
  type Property,
  type PropertyValue,
} from '@nova/shared';
import { describe, expect, it } from 'vitest';
import { calculate, calculationsFor } from './calculate';
import type { Row } from './rows';

const property = (type: Property['type'], ids: string[] = []): Property => ({
  id: 'p',
  name: 'Ustun',
  type,
  options: ids.map((id) => ({ id, name: id, color: 'gray' })),
});
const rows = (...values: (PropertyValue | undefined)[]): Row[] =>
  values.map((value): Row => {
    return { page: {} as PageDto, values: value === undefined ? {} : { p: value } };
  });

describe('calculate', () => {
  it('sonlar: bo`sh kataklar hisobga kirmaydi', () => {
    const number = property('number');
    const data = rows(4, undefined, 1, 0.1, 0.2);
    const results = (['sum', 'average', 'median', 'min', 'max', 'range'] as const).map((kind) =>
      calculate(kind, number, data),
    );
    expect(results).toEqual(['5.3', '1.325', '0.6', '0.1', '4', '3.9']);
    expect(calculate('median', number, rows(3, 1, 2))).toBe('2');
    expect(calculate('average', number, rows(undefined))).toBe('–');
    expect(calculate('sum', number, [])).toBe('0');
  });

  it('sanoq va foizlar', () => {
    const tags = property('multi_select', ['a', 'b']);
    const data = rows(['a', 'b'], ['a'], undefined);
    const results = (
      ['count_all', 'count_values', 'count_unique', 'count_empty', 'percent_not_empty'] as const
    ).map((kind) => calculate(kind, tags, data));
    expect(results).toEqual(['3', '3', '2', '1', '66.7%']);
    expect(calculate('percent_empty', tags, [])).toBe('0%');
  });

  it('checkbox', () => {
    const check = property('checkbox');
    expect(calculate('unchecked', check, rows(true, false, undefined))).toBe('2');
    expect(calculate('percent_checked', check, rows(true, false))).toBe('50%');
  });

  it('sana oralig`i tugash kunini ham oladi', () => {
    const date = property('date');
    const data = rows(
      { start: '2026-12-01', end: '2026-12-10' },
      { start: '2026-12-05', end: null },
    );
    expect(calculate('date_range', date, data)).toBe('9 days');
    expect(calculate('latest_date', date, data)).toBe('December 10, 2026');
    expect(calculate('earliest_date', date, [])).toBe('–');
  });

  it('har bir hisob kamida bitta turda bor', () => {
    const offered = PROPERTY_TYPES.flatMap((type) => calculationsFor(type).flatMap(([, c]) => c));
    expect(new Set(offered)).toEqual(new Set(CALCULATIONS));
  });
});
