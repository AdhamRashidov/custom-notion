import type { Filter, FilterOperator, Property, PropertyType } from '@nova/shared';

type Operators = [operator: FilterOperator, label: string][];

const EMPTINESS: Operators = [
  ['is_empty', 'Is empty'],
  ['is_not_empty', 'Is not empty'],
];
const TEXT: Operators = [
  ['contains', 'Contains'],
  ['does_not_contain', 'Does not contain'],
  ['is', 'Is'],
  ['is_not', 'Is not'],
  ['starts_with', 'Starts with'],
  ['ends_with', 'Ends with'],
  ...EMPTINESS,
];
const NUMBER: Operators = [
  ['is', '='],
  ['is_not', '≠'],
  ['greater_than', '>'],
  ['less_than', '<'],
  ['greater_or_equal', '≥'],
  ['less_or_equal', '≤'],
  ...EMPTINESS,
];
const OPTION: Operators = [['is', 'Is'], ['is_not', 'Is not'], ...EMPTINESS];
const PEOPLE: Operators = [
  ['contains', 'Contains'],
  ['does_not_contain', 'Does not contain'],
  ...EMPTINESS,
];
const DATE: Operators = [
  ['is_relative', 'Is relative to today'],
  ['is', 'Is'],
  ['is_before', 'Is before'],
  ['is_after', 'Is after'],
  ['is_on_or_before', 'Is on or before'],
  ['is_on_or_after', 'Is on or after'],
  ['is_between', 'Is between'],
  ...EMPTINESS,
];

/** Har bir tur uchun mumkin bo'lgan shartlar; birinchisi yangi filtrda sukut bo'yicha turadi. */
export const OPERATORS: Record<PropertyType, Operators> = {
  text: TEXT,
  url: TEXT,
  email: TEXT,
  phone: TEXT,
  number: NUMBER,
  select: OPTION,
  status: OPTION,
  multi_select: [['contains', 'Contains'], ['does_not_contain', 'Does not contain'], ...EMPTINESS],
  date: DATE,
  created_time: DATE,
  last_edited_time: DATE,
  person: PEOPLE,
  created_by: PEOPLE,
  last_edited_by: PEOPLE,
  files: EMPTINESS,
  checkbox: [['is', 'Is']],
};

export const needsValue = (operator: FilterOperator) =>
  operator !== 'is_empty' && operator !== 'is_not_empty';

/** Shart almashganda mos kelmaydigan eski qiymat tashlanadi. */
export function defaultFilterValue(type: PropertyType, operator: FilterOperator): Filter['value'] {
  if (type === 'checkbox') return true;
  return operator === 'is_relative' ? 'this_week' : null;
}

export function newFilter({ id: propertyId, type }: Property): Filter {
  const operator = OPERATORS[type][0]![0];
  const value = defaultFilterValue(type, operator);
  return { id: crypto.randomUUID(), propertyId, operator, value };
}
