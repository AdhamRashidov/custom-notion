import {
  defaultStatus,
  type Filter,
  hasOptions,
  type Property,
  type PropertyValue,
  type RowValues,
  type Sort,
  TITLE_ID,
  type ViewSettings,
} from '@nova/shared';
import { dayOf, relativeRange } from './dates';
import { needsValue } from './operators';
import { ME, NOBODY, type People } from './people';
import { cellValue, findProperty, isPeople, type Row, rowText } from './rows';

/** To'ldirilmagan filtr hech narsani yashirmaydi. */
export const isActive = ({ operator, value }: Filter): boolean => {
  if (!needsValue(operator)) return true;
  if (operator === 'is_between') return Array.isArray(value) && value.filter(Boolean).length === 2;
  return value !== null && value !== '' && !(Array.isArray(value) && value.length === 0);
};

const startDay = (value: PropertyValue | undefined): string | undefined =>
  typeof value === 'object' && !Array.isArray(value) ? dayOf(value.start) : undefined;

function matchesDate({ operator, value }: Filter, day: string | undefined, today: string) {
  if (!day) return false;
  const inRange = (range: string[] | null) =>
    range !== null && day >= range[0]! && day <= range[1]!;
  if (Array.isArray(value)) return inRange([...value].sort());
  const target = String(value);
  switch (operator) {
    case 'is_relative':
      return inRange(relativeRange(target, today));
    case 'is_before':
      return day < target;
    case 'is_after':
      return day > target;
    case 'is_on_or_before':
      return day <= target;
    case 'is_on_or_after':
      return day >= target;
    default:
      return day === target;
  }
}

function matchesNumber({ operator, value }: Filter, actual: PropertyValue | undefined) {
  if (operator === 'is_not') return actual !== value;
  if (typeof actual !== 'number' || typeof value !== 'number') return false;
  switch (operator) {
    case 'greater_than':
      return actual > value;
    case 'less_than':
      return actual < value;
    case 'greater_or_equal':
      return actual >= value;
    case 'less_or_equal':
      return actual <= value;
    default:
      return actual === value;
  }
}

/** Variantlar va odamlar: filtrdagilardan birortasi katakda bormi. */
function matchesAny({ operator, value }: Filter, actual: PropertyValue | undefined) {
  const chosen = [actual].flat();
  const found = [value].flat().some((id) => chosen.includes(id as string));
  return operator === 'is_not' || operator === 'does_not_contain' ? !found : found;
}

function matchesText({ operator, value }: Filter, actual: string) {
  const text = actual.toLowerCase();
  const target = String(value).toLowerCase();
  switch (operator) {
    case 'is':
      return text === target;
    case 'is_not':
      return text !== target;
    case 'does_not_contain':
      return !text.includes(target);
    case 'starts_with':
      return text.startsWith(target);
    case 'ends_with':
      return text.endsWith(target);
    default:
      return text.includes(target);
  }
}

/** "Me" o'rniga ko'rayotgan odam; kirmagan odamga hech kim mos kelmaydi. */
const withMyself = (filter: Filter, { me }: People): Filter => ({
  ...filter,
  value: [filter.value].flat().map((id) => (id === ME ? (me ?? ME) : String(id))),
});

export function matches(
  filter: Filter,
  property: Property,
  row: Row,
  today: string,
  people: People = NOBODY,
): boolean {
  const value = cellValue(property, row);
  if (filter.operator === 'is_empty') return value === undefined;
  if (filter.operator === 'is_not_empty') return value !== undefined;
  if (hasOptions(property.type)) return matchesAny(filter, value);
  if (isPeople(property)) return matchesAny(withMyself(filter, people), value);
  switch (property.type) {
    case 'checkbox':
      return (value ?? false) === filter.value;
    case 'number':
      return matchesNumber(filter, value);
    case 'date':
    case 'created_time':
    case 'last_edited_time':
      return matchesDate(filter, startDay(value), today);
    default:
      return matchesText(filter, rowText(property, row));
  }
}

const COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Variantlar nomi bo'yicha emas, ro'yxatdagi tartibi bo'yicha saralanadi. */
function sortKey(property: Property, row: Row, { nameOf }: People): string | number | undefined {
  const value = cellValue(property, row);
  if (property.type === 'checkbox') return value ? 1 : 0;
  if (value === undefined || typeof value === 'number') return value;
  if (hasOptions(property.type)) {
    const [first] = [value].flat();
    return property.options.findIndex((o) => o.id === first);
  }
  return typeof value === 'object' && !Array.isArray(value)
    ? value.start
    : rowText(property, row, nameOf);
}

/** Bo'sh kataklar yo'nalishdan qat'i nazar oxirida turadi. */
function compareBy(property: Property, direction: Sort['direction'], people: People) {
  const sign = direction === 'ascending' ? 1 : -1;
  return (a: Row, b: Row): number => {
    const [x, y] = [sortKey(property, a, people), sortKey(property, b, people)];
    if (x === undefined || y === undefined)
      return Number(x === undefined) - Number(y === undefined);
    if (typeof x === 'number' && typeof y === 'number') return sign * (x - y);
    return sign * COLLATOR.compare(String(x), String(y));
  };
}

type Query = {
  rows: Row[];
  properties: Property[];
  view: Pick<ViewSettings, 'filters' | 'sorts'>;
  search: string;
  today: string;
  people?: People;
  /** Filtrga tushmasa ham ko'rinadigan (hozirgina yaratilgan) qator */
  keepId?: string;
};

/** Ko'rinishning filtri, qidiruv va saralash. Saralash bo'lmasa qatorlar o'z tartibida qoladi. */
export function queryRows({
  rows,
  properties,
  view,
  search,
  today,
  people = NOBODY,
  keepId,
}: Query): Row[] {
  const filters = view.filters.filter(isActive).flatMap((filter) => {
    const property = findProperty(properties, filter.propertyId);
    return property ? [{ filter, property }] : [];
  });
  const comparers = view.sorts.flatMap(({ propertyId, direction }) => {
    const property = findProperty(properties, propertyId);
    return property ? [compareBy(property, direction, people)] : [];
  });
  const needle = search.trim().toLowerCase();
  const found = (row: Row) =>
    !needle ||
    [findProperty(properties, TITLE_ID)!, ...properties].some((property) =>
      rowText(property, row, people.nameOf).toLowerCase().includes(needle),
    );
  return rows
    .filter(
      (row) =>
        row.page.id === keepId ||
        (filters.every(({ filter, property }) => matches(filter, property, row, today, people)) &&
          found(row)),
    )
    .sort((a, b) => {
      for (const compare of comparers) {
        const order = compare(a, b);
        if (order !== 0) return order;
      }
      return 0;
    });
}

/** Yangi qator filtrlangan ko'rinishda yo'qolib qolmasligi uchun filtrga mos qiymat bilan ochiladi. */
export function valuesForNewRow(
  filters: Filter[],
  properties: Property[],
  today: string,
  { me }: People = NOBODY,
) {
  const values: RowValues = {};
  for (const filter of filters.filter(isActive)) {
    const property = properties.find((p) => p.id === filter.propertyId);
    if (!property || !['is', 'contains', 'is_relative'].includes(filter.operator)) continue;
    const { value } = filter;
    const [first] = [value].flat();
    if (property.type === 'date') {
      const range = filter.operator === 'is_relative' ? relativeRange(String(value), today) : null;
      const isNow = range && range[0] <= today && today <= range[1];
      const day = range ? (isNow ? today : range[0]) : String(value);
      values[property.id] = { start: day, end: null };
    } else if (property.type === 'status') {
      const isDefault = [value].flat().includes(defaultStatus(property) ?? '');
      if (!isDefault) values[property.id] = first as string;
    } else if (property.type === 'multi_select') {
      values[property.id] = [first as string];
    } else if (property.type === 'person') {
      const id = first === ME ? me : (first as string);
      if (id) values[property.id] = [id];
    } else if (property.type === 'select') {
      values[property.id] = first as string;
    } else if (['number', 'checkbox'].includes(property.type) || filter.operator === 'is') {
      values[property.id] = value as PropertyValue;
    }
  }
  return values;
}
