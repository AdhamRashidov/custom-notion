import { z } from 'zod';
import { idSchema, nameSchema, textSchema } from './primitives.js';

/** Sahifa sarlavhasi ham ustun: filtr va saralashda shu id bilan ko'rsatiladi. */
export const TITLE_ID = 'title';

export const PROPERTY_TYPES = [
  'text',
  'number',
  'select',
  'multi_select',
  'status',
  'date',
  'checkbox',
  'url',
  'email',
  'phone',
  'created_time',
  'last_edited_time',
] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const OPTION_COLORS = [
  'gray',
  'brown',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'red',
] as const;
export type OptionColor = (typeof OPTION_COLORS)[number];

export const STATUS_GROUPS = ['todo', 'in_progress', 'complete'] as const;
export type StatusGroup = (typeof STATUS_GROUPS)[number];

const optionFields = {
  name: nameSchema('Enter an option name'),
  color: z.enum(OPTION_COLORS),
  /** Faqat Status ustunida */
  group: z.enum(STATUS_GROUPS).optional(),
};
/** Id'ni klient beradi: qayta yuborilgan so'rov ikkinchi variant yaratmaydi. */
export const addOptionSchema = z.object({ id: idSchema, ...optionFields });
export const updateOptionSchema = z.object(optionFields).partial();
export type PropertyOption = z.infer<typeof addOptionSchema>;
export type UpdateOptionInput = z.infer<typeof updateOptionSchema>;

export type Property = {
  id: string;
  name: string;
  type: PropertyType;
  /** Select, Multi-select va Status uchun; boshqalarda bo'sh */
  options: PropertyOption[];
};

export const hasOptions = (type: PropertyType) =>
  type === 'select' || type === 'multi_select' || type === 'status';
/** Qiymati sahifaning o'zidan olinadi, tahrirlanmaydi. */
export const isComputed = (type: PropertyType) =>
  type === 'created_time' || type === 'last_edited_time';

const propertyName = nameSchema('Enter a property name');
/** `afterId`: qaysi ustundan keyin; null = birinchi, berilmasa oxirida. */
const afterId = idSchema.nullable();
export const addPropertySchema = z.object({
  type: z.enum(PROPERTY_TYPES),
  name: propertyName.optional(),
  afterId: afterId.optional(),
});
export type AddPropertyInput = z.infer<typeof addPropertySchema>;
export const updatePropertySchema = z.object({
  name: propertyName.optional(),
  type: z.enum(PROPERTY_TYPES).optional(),
});
export type UpdatePropertyInput = z.infer<typeof updatePropertySchema>;
export const movePropertySchema = z.object({ afterId });
export type MovePropertyInput = z.infer<typeof movePropertySchema>;

/** Vaqt mintaqasiz mahalliy sana: `2026-12-28` yoki `2026-12-28T09:30`. */
const localDate = z.union([z.iso.date(), z.iso.datetime({ local: true, precision: -1 })]);
const dateValue = z
  .object({ start: localDate, end: localDate.nullable() })
  .refine(({ start, end }) => !end || end.length === start.length, 'Dates must both have a time')
  .refine(({ start, end }) => !end || end >= start, 'The end date is before the start date');
export type DateValue = z.infer<typeof dateValue>;

export type PropertyValue = string | number | boolean | string[] | DateValue;
/** Bitta qatorning qiymatlari, ustun id'si bo'yicha. Bo'sh katak umuman yozilmaydi. */
export type RowValues = Record<string, PropertyValue>;

/** Ustunga yozish mumkin bo'lgan qiymat; `null` katakni bo'shatadi. */
export function valueSchema({ type, options }: Property): z.ZodType<PropertyValue | null> {
  const option = z.string().refine((id) => options.some((o) => o.id === id), 'Option not found');
  switch (type) {
    case 'text':
      return textSchema(2000).nullable();
    case 'url':
    case 'email':
    case 'phone':
      return textSchema(500).nullable();
    case 'number':
      return z.number().nullable();
    case 'checkbox':
      return z.boolean().nullable();
    case 'date':
      return dateValue.nullable();
    case 'select':
    case 'status':
      return option.nullable();
    case 'multi_select':
      return z
        .array(option)
        .refine((ids) => new Set(ids).size === ids.length, 'Options must not repeat')
        .nullable();
    case 'created_time':
    case 'last_edited_time':
      return z.never('This property is filled in automatically');
  }
}

/** Qiymat turi ustunga bog'liq, shuning uchun u keyin `valueSchema` bilan tekshiriladi. */
const anyValue = z.unknown();
export const setValueSchema = z.object({ propertyId: idSchema, value: anyValue });
export type SetValueInput = { propertyId: string; value: PropertyValue | null };
export const createRowSchema = z.object({
  title: textSchema(500).default(''),
  values: z.record(idSchema, anyValue).default({}),
  /** "New" tugmasi qatorni tepaga, jadval ostidagi "New page" pastga qo'shadi */
  atStart: z.boolean().default(false),
});
export type CreateRowInput = { title?: string; values?: RowValues; atStart?: boolean };
export type CreateRowCommand = z.output<typeof createRowSchema>;

export const FILTER_OPERATORS = [
  'is',
  'is_not',
  'contains',
  'does_not_contain',
  'starts_with',
  'ends_with',
  'greater_than',
  'less_than',
  'greater_or_equal',
  'less_or_equal',
  'is_before',
  'is_after',
  'is_on_or_before',
  'is_on_or_after',
  'is_between',
  'is_relative',
  'is_empty',
  'is_not_empty',
] as const;
export type FilterOperator = (typeof FILTER_OPERATORS)[number];

const propertyRef = z.union([z.literal(TITLE_ID), idSchema]);
const filterSchema = z.object({
  id: idSchema,
  propertyId: propertyRef,
  operator: z.enum(FILTER_OPERATORS),
  /** Tanlangan variantlar va sana oralig'i ro'yxat bo'ladi; null = hali to'ldirilmagan */
  value: z
    .union([textSchema(500), z.number(), z.boolean(), z.array(textSchema(100)).max(100)])
    .nullable(),
});
export type Filter = z.infer<typeof filterSchema>;
const sortSchema = z.object({
  propertyId: propertyRef,
  direction: z.enum(['ascending', 'descending']),
});
export type Sort = z.infer<typeof sortSchema>;

export const COLUMN_WIDTH = { min: 80, max: 800, title: 280, other: 200 } as const;
const viewSchema = z.object({
  name: nameSchema('Enter a view name'),
  hidden: z.array(idSchema).max(200),
  wrapped: z.array(propertyRef).max(200),
  widths: z.record(propertyRef, z.int().min(COLUMN_WIDTH.min).max(COLUMN_WIDTH.max)),
  /** Hammasi bajarilishi kerak (And) */
  filters: z.array(filterSchema).max(50),
  sorts: z.array(sortSchema).max(20),
});
export type TableView = z.infer<typeof viewSchema>;
export const updateViewSchema = viewSchema.partial();
export type UpdateViewInput = z.infer<typeof updateViewSchema>;

/** Ustun kengligi bittalab yoziladi, qolgan sozlamalar butunligicha almashadi. */
export const mergeView = (view: TableView, changes: UpdateViewInput): TableView => ({
  ...view,
  ...changes,
  widths: { ...view.widths, ...changes.widths },
});

/** O'chirilgan variant filtrda qolsa, u hamma qatorni yashirib qo'yadi. */
export const withoutOption = (view: TableView, optionId: string): TableView => ({
  ...view,
  filters: view.filters.map((filter) =>
    Array.isArray(filter.value)
      ? { ...filter, value: filter.value.filter((id) => id !== optionId) }
      : filter,
  ),
});

export type DatabaseSchemaDto = { properties: Property[]; view: TableView };
/** Qatorlar oddiy sahifa: sarlavhasi va tartibi sahifalar ro'yxatida, bu yerda faqat qiymatlari. */
export type DatabaseDto = DatabaseSchemaDto & { values: Record<string, RowValues> };
