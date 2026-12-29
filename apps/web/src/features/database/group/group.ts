import {
  type DateValue,
  hasOptions,
  isComputed,
  isDateType,
  isPerson,
  NO_GROUP,
  type Property,
  type PropertyOption,
  type PropertyValue,
  type RowValues,
  STATUS_GROUPS,
  type ViewSettings,
} from '@nova/shared';
import { moveDate } from '../date-move';
import { daysBetween, parseLocal } from '../dates';
import { cellValue, displayText, type Row } from '../rows';

type Bucket = {
  /** Ko'rinish sozlamalarida shu kalit saqlanadi */
  key: string;
  label: string;
  option?: PropertyOption;
  /** Shu guruhda yaratilgan yoki unga ko'chirilgan qatorning qiymati */
  value: PropertyValue | null;
};
export type Group = Bucket & { rows: Row[] };
export type PersonName = (id: string) => string;

const KEY_MAX = 200;
const MAX_KEYS = 500;
const MONTH = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
const COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

const emptyBucket = ({ name }: Property): Bucket => ({
  key: NO_GROUP,
  label: `No ${name}`,
  value: null,
});
const checkboxBucket = (checked: boolean): Bucket => ({
  key: String(checked),
  label: checked ? 'Checked' : 'Unchecked',
  value: checked,
});
const optionBucket = ({ type }: Property, option: PropertyOption): Bucket => ({
  key: option.id,
  label: option.name,
  option,
  value: type === 'multi_select' ? [option.id] : option.id,
});
const monthBucket = (month: string): Bucket => ({
  key: month,
  label: MONTH.format(parseLocal(`${month}-01`)),
  value: { start: `${month}-01`, end: null },
});

function orderedOptions({ type, options }: Property): PropertyOption[] {
  if (type !== 'status') return options;
  return STATUS_GROUPS.flatMap((group) => options.filter((o) => (o.group ?? 'todo') === group));
}

/** Qatorsiz ham ko'rinadigan guruhlar. Status hech qachon bo'sh bo'lmaydi. */
function fixedBuckets(property: Property): Bucket[] {
  const { type } = property;
  if (type === 'checkbox') return [checkboxBucket(false), checkboxBucket(true)];
  if (isComputed(type)) return [];
  const options = orderedOptions(property).map((option) => optionBucket(property, option));
  return type === 'status' && options.length > 0 ? options : [emptyBucket(property), ...options];
}

/** Bitta qiymat tushadigan guruhlar: Multi-select va Person'da bir nechta bo'lishi mumkin. */
function bucketsOf(
  property: Property,
  value: PropertyValue | undefined,
  personName: PersonName,
): Bucket[] {
  const { type, options } = property;
  if (type === 'checkbox') return [checkboxBucket(value === true)];
  if (value === undefined) return [emptyBucket(property)];
  if (hasOptions(type)) {
    const ids = [value].flat();
    return options.filter((o) => ids.includes(o.id)).map((o) => optionBucket(property, o));
  }
  if (isPerson(type)) {
    return (value as string[]).map((id) => ({ key: id, label: personName(id), value: [id] }));
  }
  if (isDateType(type)) return [monthBucket((value as DateValue).start.slice(0, 7))];
  const label = displayText(property, value);
  return [{ key: label.slice(0, KEY_MAX).replace(/[\uD800-\uDBFF]$/, ''), label, value }];
}

const compareFound = ({ type }: Property) =>
  isDateType(type)
    ? (a: Bucket, b: Bucket) => (a.key < b.key ? -1 : 1)
    : (a: Bucket, b: Bucket) => COLLATOR.compare(a.label, b.label);

type Settings = Pick<ViewSettings, 'groupOrder' | 'hiddenGroups' | 'hideEmptyGroups'>;
export type Groups = {
  /** Yashirilganlari ham, ko'rinish tartibida */
  all: Group[];
  shown: Group[];
  hidden: Group[];
};

/** Qatorlar guruh ichida kelgan tartibida qoladi: filtr va saralash oldin qo'llangan. */
export function groupRows(
  rows: Row[],
  property: Property,
  { groupOrder, hiddenGroups, hideEmptyGroups }: Settings,
  personName: PersonName,
): Groups {
  const fixed = fixedBuckets(property).map((bucket): Group => ({ ...bucket, rows: [] }));
  const byKey = new Map(fixed.map((group) => [group.key, group]));
  for (const row of rows) {
    for (const bucket of bucketsOf(property, cellValue(property, row), personName)) {
      const group = byKey.get(bucket.key) ?? { ...bucket, rows: [] };
      byKey.set(bucket.key, group);
      group.rows.push(row);
    }
  }
  const found = [...byKey.values()].slice(fixed.length).sort(compareFound(property));
  const rank = new Map(groupOrder.map((key, index) => [key, index]));
  const rankOf = ({ key }: Group) => rank.get(key) ?? groupOrder.length;
  const all = [...fixed, ...found].sort((a, b) => rankOf(a) - rankOf(b));
  const isHidden = ({ key }: Group) => hiddenGroups.includes(key);
  return {
    all,
    shown: all.filter((g) => !isHidden(g) && !(hideEmptyGroups && g.rows.length === 0)),
    hidden: all.filter(isHidden),
  };
}

/** Oy uzunroq yoki qisqaroq bo'lsa kun chegarada qoladi; soat, davomiylik va eslatma ham suriladi. */
function moveToMonth(value: DateValue, month: string): DateValue {
  const { start } = value;
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  const lastDay = new Date(year, monthNumber, 0).getDate();
  const day = Math.min(Number(start.slice(8, 10)), lastDay);
  const target = `${month}-${String(day).padStart(2, '0')}`;
  return moveDate(value, daysBetween(start, target));
}

/** Qator `from` guruhidan `to` ga o'tganda yoziladigan qiymat; ko'p qiymatlida faqat bittasi almashadi. */
export function valueInGroup(
  { type }: Property,
  current: PropertyValue | undefined,
  from: string,
  { key, value }: Pick<Group, 'key' | 'value'>,
): PropertyValue | null {
  if (value === null || current === undefined) return value;
  if (type === 'multi_select' || type === 'person') {
    return [...(current as string[]).filter((id) => id !== from && id !== key), key];
  }
  return type === 'date' ? moveToMonth(current as DateValue, key) : value;
}

/** Guruh ichida yaratilgan qatorning qiymati. */
export const valuesInGroup = (property: Property | undefined, { value }: Group): RowValues =>
  property && value !== null && !isComputed(property.type) ? { [property.id]: value } : {};

/** `afterId: null` = boshiga. */
export function moveKey(keys: string[], key: string, afterId: string | null): string[] {
  const others = keys.filter((other) => other !== key);
  const index = afterId === null ? 0 : others.indexOf(afterId) + 1;
  return others.toSpliced(index, 0, key).slice(0, MAX_KEYS);
}

export type DropPlace = { id: string | null; after: boolean };

/**
 * Qator tashlangan joy: butun ro'yxatda qaysi qatordan keyin turishi. `undefined` = o'z joyida
 * qoladi. `place.id: null` = guruhning oxiri.
 */
export function placeInList(
  all: string[],
  group: string[],
  moved: string,
  { id, after }: DropPlace,
): string | null | undefined {
  if (id === moved) return undefined;
  if (id === null) return group.filter((other) => other !== moved).at(-1);
  if (after) return id;
  const others = all.filter((other) => other !== moved);
  return others[others.indexOf(id) - 1] ?? null;
}
