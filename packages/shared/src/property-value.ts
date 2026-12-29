import {
  type DateValue,
  hasOptions,
  isComputed,
  type MoveOptionInput,
  OPTION_COLORS,
  type Property,
  type PropertyOption,
  type PropertyType,
  type PropertyValue,
  valueSchema,
} from './database.js';

const isDate = (value: PropertyValue): value is DateValue =>
  typeof value === 'object' && !Array.isArray(value);

/** Variantning yangi joyi: tartib ham, guruh ham bitta amalda. */
export function moveOption(
  options: PropertyOption[],
  id: string,
  { afterId, group }: MoveOptionInput,
): PropertyOption[] {
  const moved = options.find((o) => o.id === id);
  if (!moved || id === afterId) return options;
  const others = options.filter((o) => o.id !== id);
  const index = others.findIndex((o) => o.id === afterId) + 1;
  return others.toSpliced(index, 0, { ...moved, ...(group && { group }) });
}

export const isComplete = ({ options }: Property, value: PropertyValue | undefined): boolean =>
  options.some((o) => o.id === value && o.group === 'complete');

/** Status belgilash katagi bo'lib ko'rsatilganda: belgilansa birinchi "Complete", olinsa undan boshqasi. */
export function statusForCheck(property: Property, isChecked: boolean): string | undefined {
  const { options } = property;
  if (isChecked) return options.find((o) => o.group === 'complete')?.id;
  const initial = defaultStatus(property);
  return isComplete(property, initial) ? options.find((o) => o.group !== 'complete')?.id : initial;
}

/** Yangi qator va bo'sh katak holati. Tanlangani o'chirilgan bo'lsa "To-do" guruhining birinchisi. */
export const defaultStatus = ({ options, defaultOptionId }: Property): string | undefined =>
  (
    options.find((o) => o.id === defaultOptionId) ??
    options.find((o) => o.group === 'todo') ??
    options[0]
  )?.id;

/**
 * Katakda ko'rinadigan qiymat: o'chirilgan variantlar tashlanadi, bo'sh Status o'z sukutini oladi.
 * Qator boshqa joyda turganida ustun turi almashgan bo'lishi mumkin: mos kelmagan qiymat bo'sh katak.
 */
export function readValue(property: Property, stored?: PropertyValue): PropertyValue | undefined {
  const { type, options } = property;
  if (hasOptions(type)) {
    const ids = [stored].flat().filter((id) => options.some((o) => o.id === id)) as string[];
    if (type === 'multi_select') return ids.length ? ids : undefined;
    return ids[0] ?? (type === 'status' ? defaultStatus(property) : undefined);
  }
  if (stored === undefined || stored === '') return undefined;
  return hasShapeOf(type, stored) ? stored : undefined;
}

function hasShapeOf(type: PropertyType, value: PropertyValue): boolean {
  if (type === 'person' || type === 'files') return Array.isArray(value) && value.length > 0;
  if (type === 'date') return isDate(value);
  if (type === 'number') return typeof value === 'number';
  return typeof value === (type === 'checkbox' ? 'boolean' : 'string');
}

/** Qiymatning matn ko'rinishi: qidiruv, saralash va turni almashtirish shundan foydalanadi. */
export function valueText(property: Property, value: PropertyValue | undefined): string {
  // Odam va fayl nomlari bu yerda noma'lum, id'si esa hech kimga kerak emas
  if (value === undefined || property.type === 'person' || property.type === 'files') return '';
  const optionName = (id: string) => property.options.find((o) => o.id === id)?.name ?? '';
  if (Array.isArray(value)) return value.map(optionName).join(', ');
  if (isDate(value)) return [value.start, value.end].filter(Boolean).join(' → ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return hasOptions(property.type) ? optionName(String(value)) : String(value);
}

const THOUSANDS = /^[-+]?\d{1,3}(,\d{3})+(\.|$)/;
const DECIMAL = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i;

/** "1,250.5" da vergul minglikni ajratadi, "1,5" da esa kasrni. */
export function parseNumber(text: string): number | undefined {
  const compact = text.replace(/\s/g, '');
  const plain = THOUSANDS.test(compact) ? compact.replaceAll(',', '') : compact.replace(',', '.');
  const number = Number(plain);
  return DECIMAL.test(plain) && Number.isFinite(number) ? number : undefined;
}

const DATE_START = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?/;

function parseText(type: PropertyType, text: string): PropertyValue | undefined {
  switch (type) {
    case 'number':
      return parseNumber(text);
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
const OPTION_NAME_MAX = 80;

/** Kesilgan joyda emoji yarmi qolib ketmasin: bunday matnni baza qabul qilmaydi. */
const toOptionName = (text: string) =>
  text
    .trim()
    .slice(0, OPTION_NAME_MAX)
    .replace(/[\uD800-\uDBFF]$/, '')
    .trim();

function initialOptions(from: Property, type: PropertyType, createId: () => string) {
  if (!hasOptions(type)) return [];
  const inherited: PropertyOption[] = from.options.map(({ group, ...option }) =>
    type === 'status' ? { ...option, group: group ?? 'todo' } : option,
  );
  return type === 'status' && inherited.length === 0
    ? DEFAULT_STATUSES.map((status) => ({ ...status, id: createId() }))
    : inherited;
}

export type Conversion = {
  options: PropertyOption[];
  /** Kiritilgan qiymatlar tartibida; o'tkazib bo'lmagani `undefined` */
  values: (PropertyValue | undefined)[];
  /** Nechta katak qiymatini butunlay yoki qisman yo'qotadi */
  lost: number;
};

/**
 * Ustun turi almashganda qiymatlarni yangi turga o'tkazadi. Variantli turlar orasida variantning
 * o'zi saqlanadi, qolganlari matn orqali o'tadi.
 */
export function convertValues(
  from: Property,
  type: PropertyType,
  stored: (PropertyValue | undefined)[],
  createId: () => string,
): Conversion {
  const options: PropertyOption[] = initialOptions(from, type, createId);
  const target: Property = { ...from, type, options };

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

  const toOptions = (text: string) => {
    const names = (type === 'multi_select' ? text.split(',') : [text])
      .map((name) => name.trim())
      .filter(Boolean);
    const ids = names.map((name) => optionId(toOptionName(name))).filter((id) => id !== undefined);
    const isComplete =
      ids.length === names.length && names.every((name) => name.length <= OPTION_NAME_MAX);
    return { value: type === 'multi_select' ? [...new Set(ids)] : ids[0], isComplete };
  };

  const convert = (value: PropertyValue) => {
    if (isComputed(type) || type === 'person' || type === 'files') {
      return { value: undefined, isComplete: false };
    }
    if (!hasOptions(type)) {
      return { value: parseText(type, valueText(from, value)), isComplete: true };
    }
    if (!hasOptions(from.type)) return toOptions(valueText(from, value));
    const ids = [value].flat() as string[];
    if (type === 'multi_select') return { value: ids, isComplete: true };
    return { value: ids[0], isComplete: ids.length === 1 };
  };

  let lost = 0;
  const values = stored.map((raw) => {
    const current = readValue(from, raw);
    if (current === undefined) return undefined;
    const { value, isComplete } = convert(current);
    const isValid = value !== undefined && valueSchema(target).safeParse(value).success;
    const kept = isValid ? readValue(target, value) : undefined;
    if (kept === undefined || !isComplete) lost += 1;
    return kept;
  });
  return { options, values, lost };
}
