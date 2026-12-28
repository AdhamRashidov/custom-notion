import {
  type DateValue,
  hasOptions,
  isComputed,
  OPTION_COLORS,
  type Property,
  type PropertyOption,
  type PropertyType,
  type PropertyValue,
  valueSchema,
} from './database.js';

const isDate = (value: PropertyValue): value is DateValue =>
  typeof value === 'object' && !Array.isArray(value);

/** Yangi qator va bo'sh katak holati: "To-do" guruhining birinchisi. */
export const defaultStatus = ({ options }: Property): string | undefined =>
  (options.find((o) => o.group === 'todo') ?? options[0])?.id;

/** Katakda ko'rinadigan qiymat: o'chirilgan variantlar tashlanadi, bo'sh Status o'z sukutini oladi. */
export function readValue(property: Property, stored?: PropertyValue): PropertyValue | undefined {
  if (!hasOptions(property.type)) return stored === '' ? undefined : stored;
  const known = (id: unknown) => property.options.some((o) => o.id === id);
  if (Array.isArray(stored)) {
    const ids = stored.filter(known);
    return ids.length ? ids : undefined;
  }
  if (known(stored)) return stored;
  return property.type === 'status' ? defaultStatus(property) : undefined;
}

/** Qiymatning matn ko'rinishi: qidiruv, saralash va turni almashtirish shundan foydalanadi. */
export function valueText(property: Property, value: PropertyValue | undefined): string {
  if (value === undefined) return '';
  const optionName = (id: string) => property.options.find((o) => o.id === id)?.name ?? '';
  if (Array.isArray(value)) return value.map(optionName).join(', ');
  if (isDate(value)) return [value.start, value.end].filter(Boolean).join(' → ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return hasOptions(property.type) ? optionName(String(value)) : String(value);
}

const DATE_START = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?/;

function parseText(type: PropertyType, text: string): PropertyValue | undefined {
  switch (type) {
    case 'number': {
      const number = Number(text.replace(/[\s,]/g, ''));
      return text.trim() && Number.isFinite(number) ? number : undefined;
    }
    case 'checkbox':
      return /^(yes|true|1)$/i.test(text.trim());
    case 'date': {
      const [start = '', end] = text.split(' → ').map((part) => DATE_START.exec(part)?.[0]);
      return { start, end: end ?? null };
    }
    default:
      return text;
  }
}

export const DEFAULT_STATUSES = [
  { name: 'Not started', color: 'gray', group: 'todo' },
  { name: 'In progress', color: 'blue', group: 'in_progress' },
  { name: 'Done', color: 'green', group: 'complete' },
] as const satisfies Omit<PropertyOption, 'id'>[];

const MAX_CONVERTED_OPTIONS = 100;

export type Conversion = {
  options: PropertyOption[];
  /** Kiritilgan qiymatlar tartibida; o'tkazib bo'lmagani `undefined` */
  values: (PropertyValue | undefined)[];
  /** Nechta to'ldirilgan katak bo'shab qoladi */
  lost: number;
};

/** Ustun turi almashganda qiymatlarni matn orqali yangi turga o'tkazadi. */
export function convertValues(
  from: Property,
  type: PropertyType,
  stored: (PropertyValue | undefined)[],
  createId: () => string,
): Conversion {
  const options: PropertyOption[] = !hasOptions(type)
    ? []
    : hasOptions(from.type)
      ? from.options.map(({ group, ...option }) =>
          type === 'status' ? { ...option, group: group ?? 'todo' } : option,
        )
      : type === 'status'
        ? DEFAULT_STATUSES.map((status) => ({ ...status, id: createId() }))
        : [];

  const optionId = (name: string): string | undefined => {
    const found = options.find((o) => o.name.toLowerCase() === name.toLowerCase());
    if (found) return found.id;
    if (options.length >= MAX_CONVERTED_OPTIONS) return undefined;
    const option: PropertyOption = {
      id: createId(),
      name,
      color: OPTION_COLORS[options.length % OPTION_COLORS.length]!,
      ...(type === 'status' && { group: 'todo' }),
    };
    options.push(option);
    return option.id;
  };

  const convert = (value: PropertyValue): PropertyValue | undefined => {
    if (isComputed(type)) return undefined;
    const text = valueText(from, value);
    if (!hasOptions(type)) return parseText(type, text);
    const names = type === 'multi_select' ? text.split(',') : [text];
    const ids = names
      .map((name) => name.trim().slice(0, 80))
      .filter(Boolean)
      .map(optionId)
      .filter((id) => id !== undefined);
    return type === 'multi_select' ? [...new Set(ids)] : ids[0];
  };

  let lost = 0;
  const values = stored.map((raw) => {
    const value = readValue(from, raw);
    if (value === undefined) return undefined;
    const converted = convert(value);
    const target: Property = { ...from, type, options };
    const valid = !isComputed(type) && valueSchema(target).safeParse(converted).success;
    const kept = valid ? readValue(target, converted) : undefined;
    if (kept === undefined) lost += 1;
    return kept;
  });
  return { options, values, lost };
}
