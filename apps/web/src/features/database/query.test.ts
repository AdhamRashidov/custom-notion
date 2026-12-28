import {
  convertValues,
  type Filter,
  type PageDto,
  parseNumber,
  type Property,
  readValue,
  type RowValues,
  type TableView,
} from '@nova/shared';
import { describe, expect, it } from 'vitest';
import { relativeRange } from './dates';
import { queryRows, valuesForNewRow } from './query';
import type { Row } from './rows';

const TODAY = '2026-12-28'; // dushanba
const option = (id: string, group?: 'todo' | 'complete') => ({
  id,
  name: id,
  color: 'gray' as const,
  group,
});
const number: Property = { id: 'n', name: 'Son', type: 'number', options: [] };
const date: Property = { id: 'd', name: 'Muddat', type: 'date', options: [] };
const check: Property = { id: 'c', name: 'Belgi', type: 'checkbox', options: [] };
const tags: Property = {
  id: 'm',
  name: 'Teg',
  type: 'multi_select',
  options: [option('x'), option('y')],
};
const status: Property = {
  id: 's',
  name: 'Holat',
  type: 'status',
  options: [option('yangi', 'todo'), option('tayyor', 'complete')],
};
const properties = [number, date, check, tags, status];

const row = (title: string, values: RowValues = {}): Row => ({
  page: {
    id: title,
    title,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  } as PageDto,
  values,
});
const day = (start: string, end: string | null = null) => ({ start, end });
const rows = [
  row('a10', { n: 10, d: day('2026-12-27'), s: 'tayyor', m: ['x', 'y'] }),
  row('a2', { n: 2, d: day('2026-12-28T09:00'), c: true, m: ['y'] }),
  row('B', { d: day('2027-01-03') }),
  row('', { n: 0 }),
];
const EMPTY: TableView = { name: '', hidden: [], wrapped: [], widths: {}, filters: [], sorts: [] };
const filter = (
  propertyId: string,
  operator: Filter['operator'],
  value: Filter['value'] = null,
): Filter => ({ id: propertyId + operator, propertyId, operator, value });
const query = (view: Partial<TableView>, search = '') =>
  queryRows({ rows, properties, view: { ...EMPTY, ...view }, search, today: TODAY }).map(
    (r) => r.page.title,
  );
const filtered = (...filters: Filter[]) => query({ filters });

describe('filtr', () => {
  it("to'ldirilmagan filtr hech narsani yashirmaydi", () => {
    expect(
      filtered(
        filter('n', 'is'),
        filter('m', 'contains', []),
        filter('d', 'is_between', ['2026-12-01', '']),
        filter('title', 'contains', ''),
      ),
    ).toHaveLength(4);
  });
  it('son: 0 bo`sh emas, bo`sh katak taqqoslashga tushmaydi', () => {
    expect(filtered(filter('n', 'less_than', 5))).toEqual(['a2', '']);
    expect(filtered(filter('n', 'is_empty'))).toEqual(['B']);
    expect(filtered(filter('n', 'is', 0))).toEqual(['']);
    expect(filtered(filter('n', 'is_not', 10))).toEqual(['a2', 'B', '']);
  });
  it('sana: muddati o`tgan, bugungi (vaqti bilan ham) va oraliq', () => {
    expect(filtered(filter('d', 'is_before', TODAY))).toEqual(['a10']);
    expect(filtered(filter('d', 'is', TODAY))).toEqual(['a2']);
    expect(filtered(filter('d', 'is_on_or_after', TODAY))).toEqual(['a2', 'B']);
    expect(filtered(filter('d', 'is_relative', 'this_week'))).toEqual(['a2', 'B']);
    expect(filtered(filter('d', 'is_between', ['2026-12-28', '2026-12-27']))).toEqual([
      'a10',
      'a2',
    ]);
  });
  it('status bo`sh bo`lsa sukutdagisi hisoblanadi', () => {
    expect(filtered(filter('s', 'is', ['yangi']))).toEqual(['a2', 'B', '']);
    expect(filtered(filter('s', 'is_not', ['yangi', 'tayyor']))).toEqual([]);
  });
  it('checkbox, teg, sarlavha va bir nechta shart birga', () => {
    expect(filtered(filter('c', 'is', false))).toEqual(['a10', 'B', '']);
    expect(filtered(filter('m', 'contains', ['x']))).toEqual(['a10']);
    expect(filtered(filter('m', 'does_not_contain', ['x']))).toEqual(['a2', 'B', '']);
    expect(filtered(filter('title', 'starts_with', 'A'), filter('n', 'greater_than', 5))).toEqual([
      'a10',
    ]);
  });
});

it("saralash: sonli matn, bo'shlar oxirida, bir nechta ustun", () => {
  const by = (propertyId: string, direction: 'ascending' | 'descending') => ({
    propertyId,
    direction,
  });
  expect(query({ sorts: [by('title', 'ascending')] })).toEqual(['a2', 'a10', 'B', '']);
  expect(query({ sorts: [by('n', 'descending')] })).toEqual(['a10', 'a2', '', 'B']);
  expect(query({ sorts: [by('n', 'ascending')] })).toEqual(['', 'a2', 'a10', 'B']);
  expect(query({ sorts: [by('s', 'ascending'), by('title', 'descending')] })).toEqual([
    'B',
    'a2',
    '',
    'a10',
  ]);
});

it('qidiruv barcha ustunlardan topadi', () => {
  expect(query({}, 'TAYYOR')).toEqual(['a10']);
  expect(query({}, 'january')).toEqual(['B']);
});

it('yangi qator filtrga mos qiymat bilan ochiladi', () => {
  const filters = [
    filter('d', 'is_relative', 'next_week'),
    filter('s', 'is', ['tayyor']),
    filter('m', 'contains', ['y', 'x']),
    filter('c', 'is', true),
    filter('n', 'greater_than', 5),
  ];
  const values = valuesForNewRow(filters, properties, TODAY);
  expect(values).toEqual({ d: day('2027-01-04'), s: 'tayyor', m: ['y'], c: true });
  const matching = { ...EMPTY, filters: filters.slice(0, 4) };
  expect(
    queryRows({
      rows: [row('yangi', values)],
      properties,
      view: matching,
      search: '',
      today: TODAY,
    }),
  ).toHaveLength(1);
});

it('nisbiy sanalar oy va yil chegarasidan to`g`ri o`tadi', () => {
  expect(relativeRange('this_week', '2027-01-03')).toEqual(['2026-12-28', '2027-01-03']);
  expect(relativeRange('next_month', '2026-12-31')).toEqual(['2027-01-01', '2027-01-31']);
  expect(relativeRange('last_month', '2028-03-31')).toEqual(['2028-02-01', '2028-02-29']);
});

it('tur almashganda nechta qiymat yo`qolishi sanaladi', () => {
  let id = 0;
  const convert = (type: Property['type'], values: Parameters<typeof convertValues>[2]) =>
    convertValues({ id: 't', name: 'T', type: 'text', options: [] }, type, values, () => `${++id}`);
  expect(convert('number', ['1,250', 'uy', '', undefined])).toMatchObject({
    values: [1250, undefined, undefined, undefined],
    lost: 1,
  });
  expect(convert('date', ['2026-12-28 → 2026-12-30', '2026-02-31'])).toMatchObject({
    values: [day('2026-12-28', '2026-12-30'), undefined],
    lost: 1,
  });
  const multi = convert('multi_select', ['Uy, ish', 'ISH']);
  expect(multi.options.map((o) => o.name)).toEqual(['Uy', 'ish']);
  expect(multi.values).toEqual([['1', '2'], ['2']]);
});

describe('qiymatlarni o`qish va o`tkazish', () => {
  let id = 0;
  const convert = (
    from: Property,
    type: Property['type'],
    values: Parameters<typeof convertValues>[2],
  ) => convertValues(from, type, values, () => `yangi${++id}`);
  const text: Property = { id: 't', name: 'T', type: 'text', options: [] };

  it('ustun turiga mos kelmaydigan eski qiymat bo`sh katak', () => {
    expect(readValue(date, 'hello')).toBeUndefined();
    expect(readValue(number, 'hello')).toBeUndefined();
    expect(readValue(text, day('2026-12-28'))).toBeUndefined();
    expect(readValue(tags, 'x')).toEqual(['x']);
    expect(readValue(status, ['tayyor'])).toBe('tayyor');
  });
  it('uzun matn variantga aylansa emoji bo`linmaydi va yo`qotish sanaladi', () => {
    const { options, lost } = convert(text, 'select', ['a'.repeat(79) + '😀z', 'qisqa']);
    expect(options.map((o) => o.name)).toEqual(['a'.repeat(79), 'qisqa']);
    expect(lost).toBe(1);
  });
  it('variantli turlar orasida variantning o`zi saqlanadi', () => {
    const select: Property = {
      ...tags,
      type: 'select',
      options: [{ ...option('x'), name: 'Smith, John' }],
    };
    expect(convert(select, 'multi_select', ['x'])).toMatchObject({ values: [['x']], lost: 0 });
    expect(convert(tags, 'select', [['x', 'y'], ['y']])).toMatchObject({
      values: ['x', 'y'],
      lost: 1,
    });
  });
  it('variantsiz ustundan Status ochilsa sukutdagi holatlar qo`yiladi', () => {
    expect(convert({ ...tags, options: [] }, 'status', [undefined]).options).toHaveLength(3);
  });
  it.each([
    ['1,250.5', 1250.5],
    ['1,5', 1.5],
    ['1 000', 1000],
    ['-3e2', -300],
    [',', undefined],
    ['0x10', undefined],
    ['1,2,3', undefined],
    ['1e999', undefined],
  ])('son: %s', (input, expected) => {
    expect(parseNumber(input)).toBe(expected);
  });
});
