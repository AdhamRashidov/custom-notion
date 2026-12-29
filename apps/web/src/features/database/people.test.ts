import {
  convertValues,
  defaultView,
  type Filter,
  type PageDto,
  type Property,
  type RowValues,
  type Sort,
} from '@nova/shared';
import { describe, expect, it } from 'vitest';
import { ME, type People } from './people';
import { queryRows, valuesForNewRow } from './query';
import type { Row } from './rows';

const person: Property = { id: 'p', name: 'Assignee', type: 'person', options: [] };
const author: Property = { id: 'a', name: 'Created by', type: 'created_by', options: [] };
const NAMES: Record<string, string> = { u1: 'Zarina', u2: 'Bobur', u3: 'Aziz' };
const people: People = { nameOf: (id) => NAMES[id] ?? '?', me: 'u2' };
const row = (id: string, createdBy: string, values: RowValues = {}): Row => ({
  page: { id, title: '', createdBy } as PageDto,
  values,
});
const rows = [
  row('1', 'u1', { p: ['u1', 'u2'] }),
  row('2', 'u2', { p: ['u3'] }),
  row('3', 'u3'),
  row('4', 'u2', { p: ['u2'] }),
];
const filter = (
  property: Property,
  operator: Filter['operator'],
  value: Filter['value'] = null,
): Filter => ({ id: 'f', propertyId: property.id, operator, value });
const query = (filters: Filter[], sorts: Sort[] = [], search = '', viewer = people) =>
  queryRows({
    rows,
    properties: [person, author],
    view: { ...defaultView('table'), filters, sorts },
    search,
    today: '2026-12-29',
    people: viewer,
  }).map(({ page }) => page.id);

describe('odamlar ustuni', () => {
  it('filtrda birortasi mos kelsa yetadi, "Me" har kimga o`zini ko`rsatadi', () => {
    expect(query([filter(person, 'contains', ['u1', 'u3'])])).toEqual(['1', '2']);
    expect(query([filter(person, 'contains', [ME])])).toEqual(['1', '4']);
    expect(query([filter(person, 'does_not_contain', [ME])])).toEqual(['2', '3']);
    expect(query([filter(author, 'contains', [ME])])).toEqual(['2', '4']);
    expect(query([filter(person, 'is_empty')])).toEqual(['3']);
    expect(query([filter(person, 'contains', [])])).toHaveLength(4);
    const visitor = { nameOf: people.nameOf };
    expect(query([filter(person, 'contains', [ME])], [], '', visitor)).toEqual([]);
  });
  it('ismi bo`yicha qidiriladi va saralanadi, bo`shlari oxirida', () => {
    expect(query([], [], 'bobur')).toEqual(['1', '2', '4']);
    expect(query([], [{ propertyId: 'p', direction: 'ascending' }])).toEqual(['2', '4', '1', '3']);
    expect(query([], [{ propertyId: 'p', direction: 'descending' }])).toEqual(['1', '4', '2', '3']);
  });
  it('yangi qator filtrdagi odam bilan ochiladi, "Me" id`ga aylanadi', () => {
    const values = (value: string[], viewer?: People) =>
      valuesForNewRow([filter(person, 'contains', value)], [person], '2026-12-29', viewer);
    expect(values([ME], people)).toEqual({ p: ['u2'] });
    expect(values(['u1'], people)).toEqual({ p: ['u1'] });
    expect(values([ME])).toEqual({});
  });
  it('boshqa turga va boshqa turdan o`tganda qiymat yo`qoladi, oldindan sanaladi', () => {
    const convert = (from: Property, type: Property['type'], value: string | string[]) =>
      convertValues(from, type, [value, undefined], () => 'x');
    for (const type of ['text', 'select', 'multi_select', 'number', 'files'] as const) {
      expect(convert(person, type, ['u1'])).toMatchObject({
        values: [undefined, undefined],
        lost: 1,
      });
    }
    const text: Property = { ...person, type: 'text' };
    expect(convert(text, 'person', 'Zarina')).toMatchObject({
      values: [undefined, undefined],
      lost: 1,
    });
  });
});
