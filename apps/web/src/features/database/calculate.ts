import {
  type Calculation,
  type DateValue,
  isDateType,
  type Property,
  type PropertyType,
} from '@nova/shared';
import { dayOf, formatLocal, parseLocal } from './dates';
import { cellValue, type Row } from './rows';

type Choices = [category: string, calculations: Calculation[]][];

const COUNT: Choices = [
  ['Count', ['count_all', 'count_values', 'count_unique', 'count_empty', 'count_not_empty']],
  ['Percent', ['percent_empty', 'percent_not_empty']],
];
const CHECKBOX: Choices = [
  ['Count', ['count_all', 'checked', 'unchecked']],
  ['Percent', ['percent_checked', 'percent_unchecked']],
];

export function calculationsFor(type: PropertyType): Choices {
  if (type === 'checkbox') return CHECKBOX;
  if (type === 'number') {
    return [...COUNT, ['More options', ['sum', 'average', 'median', 'min', 'max', 'range']]];
  }
  if (isDateType(type)) return [...COUNT, ['Date', ['earliest_date', 'latest_date', 'date_range']]];
  return COUNT;
}

/** Menyudagi nomi va ustun ostidagi qisqa yozuvi. */
export const CALCULATION_NAMES: Record<Calculation, [menu: string, short: string]> = {
  count_all: ['Count all', 'Count'],
  count_values: ['Count values', 'Values'],
  count_unique: ['Count unique values', 'Unique'],
  count_empty: ['Count empty', 'Empty'],
  count_not_empty: ['Count not empty', 'Not empty'],
  percent_empty: ['Percent empty', 'Empty'],
  percent_not_empty: ['Percent not empty', 'Not empty'],
  checked: ['Checked', 'Checked'],
  unchecked: ['Unchecked', 'Unchecked'],
  percent_checked: ['Percent checked', 'Checked'],
  percent_unchecked: ['Percent unchecked', 'Unchecked'],
  sum: ['Sum', 'Sum'],
  average: ['Average', 'Average'],
  median: ['Median', 'Median'],
  min: ['Min', 'Min'],
  max: ['Max', 'Max'],
  range: ['Range', 'Range'],
  earliest_date: ['Earliest date', 'Earliest'],
  latest_date: ['Latest date', 'Latest'],
  date_range: ['Date range', 'Range'],
};

const NOTHING = '–';
/** 0.1 + 0.2 kabi yig'indilarning dumi ko'rinmaydi. */
const formatNumber = (value: number) => String(Number(value.toPrecision(12)));
const percent = (part: number, total: number) =>
  `${formatNumber(total ? Math.round((part / total) * 1000) / 10 : 0)}%`;
const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0);

function median(numbers: number[]): number {
  const sorted = numbers.toSorted((a, b) => a - b);
  const middle = sorted.length / 2;
  return (sorted[Math.ceil(middle) - 1]! + sorted[Math.floor(middle)]!) / 2;
}

function calculateNumber(kind: Calculation, numbers: number[]): string {
  if (kind === 'sum') return formatNumber(sum(numbers));
  if (numbers.length === 0) return NOTHING;
  const [min, max] = [Math.min(...numbers), Math.max(...numbers)];
  const results: Partial<Record<Calculation, number>> = {
    average: sum(numbers) / numbers.length,
    median: median(numbers),
    min,
    max,
    range: max - min,
  };
  return formatNumber(results[kind]!);
}

function calculateDate(kind: Calculation, dates: DateValue[]): string {
  const days = dates.flatMap(({ start, end }) => [start, end ?? start]).sort();
  const [first, last] = [days[0], days.at(-1)];
  if (!first || !last) return NOTHING;
  if (kind === 'earliest_date') return formatLocal(first);
  if (kind === 'latest_date') return formatLocal(last);
  const length = parseLocal(dayOf(last)).getTime() - parseLocal(dayOf(first)).getTime();
  const count = Math.round(length / 86_400_000);
  return `${count} ${count === 1 ? 'day' : 'days'}`;
}

export function calculate(kind: Calculation, property: Property, rows: Row[]): string {
  const total = rows.length;
  const values = rows.map((row) => cellValue(property, row)).filter((v) => v !== undefined);
  const filled = values.length;
  const checked = values.filter((value) => value === true).length;
  const items = () => values.flatMap((value) => (Array.isArray(value) ? value : [value]));
  switch (kind) {
    case 'count_all':
      return String(total);
    case 'count_values':
      return String(items().length);
    case 'count_unique':
      return String(new Set(items().map((item) => JSON.stringify(item))).size);
    case 'count_empty':
      return String(total - filled);
    case 'count_not_empty':
      return String(filled);
    case 'percent_empty':
      return percent(total - filled, total);
    case 'percent_not_empty':
      return percent(filled, total);
    case 'checked':
      return String(checked);
    case 'unchecked':
      return String(total - checked);
    case 'percent_checked':
      return percent(checked, total);
    case 'percent_unchecked':
      return percent(total - checked, total);
    case 'earliest_date':
    case 'latest_date':
    case 'date_range':
      return calculateDate(kind, values as DateValue[]);
    default:
      return calculateNumber(kind, values as number[]);
  }
}
