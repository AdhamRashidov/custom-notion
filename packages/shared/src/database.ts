import { z } from 'zod';
import type { FileDto } from './file.js';
import { bulkIds } from './page.js';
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
  'person',
  'files',
  'checkbox',
  'url',
  'email',
  'phone',
  'created_time',
  'last_edited_time',
  'created_by',
  'last_edited_by',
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
/** `afterId: null` = ro'yxat boshi; `group` faqat Status'da boshqa guruhga o'tkazadi. */
export const moveOptionSchema = z.object({
  afterId: idSchema.nullable(),
  group: z.enum(STATUS_GROUPS).optional(),
});
export type MoveOptionInput = z.infer<typeof moveOptionSchema>;

export const DATE_FORMATS = [
  'full',
  'short',
  'month_day',
  'day_month',
  'year_month',
  'relative',
] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];
export const TIME_FORMATS = ['12_hour', '24_hour'] as const;
export type TimeFormat = (typeof TIME_FORMATS)[number];
/** Turga xos sozlamalar; berilmagani sukutdagidek. Turi almashsa tashlanadi. */
const settingFields = {
  dateFormat: z.enum(DATE_FORMATS).optional(),
  timeFormat: z.enum(TIME_FORMATS).optional(),
  /** Status: yangi qator holati; berilmasa "To-do" guruhining birinchisi */
  defaultOptionId: idSchema.optional(),
  /** Status: katakda variant nomi yoki belgilash katagi */
  showAs: z.enum(['select', 'checkbox']).optional(),
};
export type PropertySettings = z.infer<z.ZodObject<typeof settingFields>>;

export type Property = {
  id: string;
  name: string;
  type: PropertyType;
  /** Select, Multi-select va Status uchun; boshqalarda bo'sh */
  options: PropertyOption[];
} & PropertySettings;

export const hasOptions = (type: PropertyType) =>
  type === 'select' || type === 'multi_select' || type === 'status';
/** Qiymati sahifaning o'zidan olinadi, tahrirlanmaydi. */
export const isComputed = (type: PropertyType) =>
  type === 'created_time' ||
  type === 'last_edited_time' ||
  type === 'created_by' ||
  type === 'last_edited_by';
export const isPerson = (type: PropertyType) =>
  type === 'person' || type === 'created_by' || type === 'last_edited_by';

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
  ...settingFields,
});
export type UpdatePropertyInput = z.infer<typeof updatePropertySchema>;
export const movePropertySchema = z.object({ afterId });
export type MovePropertyInput = z.infer<typeof movePropertySchema>;

/** Vaqt mintaqasiz mahalliy sana: `2026-12-28` yoki `2026-12-28T09:30`. */
const localDate = z.union([z.iso.date(), z.iso.datetime({ local: true, precision: -1 })]);
/** Muddatdan qancha oldin eslatiladi. Vaqtsiz sanada soat 9:00 da. */
export const REMINDERS = [
  'at_time',
  '5_minutes',
  '10_minutes',
  '15_minutes',
  '30_minutes',
  '1_hour',
  '2_hours',
  '1_day',
  '2_days',
  '1_week',
] as const;
const reminderSchema = z.object({
  before: z.enum(REMINDERS),
  /** Aniq lahza: sana mahalliy, server esa odamning vaqt mintaqasini bilmaydi */
  at: z.iso.datetime().refine((at) => !at.startsWith('0000'), 'Choose another date'),
});
export type Reminder = z.infer<typeof reminderSchema>;
const dateValue = z
  .object({ start: localDate, end: localDate.nullable(), reminder: reminderSchema.optional() })
  .refine(({ start, end }) => !end || end.length === start.length, 'Dates must both have a time')
  .refine(({ start, end }) => !end || end >= start, 'The end date is before the start date');
export type DateValue = z.infer<typeof dateValue>;

/** Person: odamlarning id'lari; Files: yuklangan fayllarning id'lari. */
const idList = z
  .array(idSchema)
  .max(100)
  .refine((ids) => new Set(ids).size === ids.length, 'Values must not repeat');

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
    case 'person':
    case 'files':
      return idList.nullable();
    case 'created_time':
    case 'last_edited_time':
    case 'created_by':
    case 'last_edited_by':
      return z.never('This property is filled in automatically');
  }
}

/** Qiymat turi ustunga bog'liq, shuning uchun u keyin `valueSchema` bilan tekshiriladi. */
const anyValue = z.unknown();
export const setValueSchema = z.object({ propertyId: idSchema, value: anyValue });
export type SetValueInput = { propertyId: string; value: PropertyValue | null };
export const setValuesSchema = setValueSchema.extend({ rowIds: bulkIds });
export type SetValuesInput = SetValueInput & { rowIds: string[] };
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

export const VIEW_LAYOUTS = ['table', 'board', 'calendar', 'timeline', 'list', 'gallery'] as const;
export type ViewLayout = (typeof VIEW_LAYOUTS)[number];
export const CALENDAR_RANGES = ['month', 'week'] as const;
export const TIMELINE_SCALES = ['week', 'biweek', 'month', 'quarter', 'year'] as const;
export const CARD_SIZES = ['small', 'medium', 'large'] as const;
export const CARD_PREVIEWS = ['none', 'cover', 'content'] as const;
export const OPEN_MODES = ['side', 'center', 'full'] as const;
/** Ustun ostidagi hisob. Qaysi turga qaysi biri mosligi web'da. */
export const CALCULATIONS = [
  'count_all',
  'count_values',
  'count_unique',
  'count_empty',
  'count_not_empty',
  'percent_empty',
  'percent_not_empty',
  'checked',
  'unchecked',
  'percent_checked',
  'percent_unchecked',
  'sum',
  'average',
  'median',
  'min',
  'max',
  'range',
  'earliest_date',
  'latest_date',
  'date_range',
] as const;
export type Calculation = (typeof CALCULATIONS)[number];

/** Guruh kaliti: variant yoki odam id'si, matn, sana bo'lagi; bo'shlari uchun `NO_GROUP`. */
export const NO_GROUP = '';
const groupKeys = z.array(textSchema(200)).max(500);

const viewSettings = z.object({
  name: nameSchema('Enter a view name'),
  layout: z.enum(VIEW_LAYOUTS),
  hidden: z.array(idSchema).max(200),
  /** Table'da ustun bo'yicha; kartalarda `TITLE_ID` hammasini anglatadi */
  wrapped: z.array(propertyRef).max(200),
  widths: z.record(propertyRef, z.int().min(COLUMN_WIDTH.min).max(COLUMN_WIDTH.max)),
  /** Hammasi bajarilishi kerak (And) */
  filters: z.array(filterSchema).max(50),
  sorts: z.array(sortSchema).max(20),
  /** Table'da ustun ostidagi hisoblar */
  calculations: z.record(propertyRef, z.enum(CALCULATIONS).nullable()),
  /** Board'da majburiy, qolganlarida ixtiyoriy */
  groupBy: idSchema.nullable(),
  /** Qo'lda qo'yilgan tartib; ro'yxatda yo'q guruhlar oxirida */
  groupOrder: groupKeys,
  hiddenGroups: groupKeys,
  collapsedGroups: groupKeys,
  hideEmptyGroups: z.boolean(),
  /** Board ustunlari variant rangida bo'yaladi */
  colorColumns: z.boolean(),
  /** Board ustuni sarlavhasidagi kartalar soni */
  hideCounts: z.boolean(),
  /** Calendar va Timeline shu sana ustunidan chiziladi */
  dateBy: idSchema.nullable(),
  calendarRange: z.enum(CALENDAR_RANGES),
  showWeekends: z.boolean(),
  timelineScale: z.enum(TIMELINE_SCALES),
  /** Timeline chapidagi jadval */
  showTable: z.boolean(),
  cardSize: z.enum(CARD_SIZES),
  cardPreview: z.enum(CARD_PREVIEWS),
  /** Rasm kartaga sig'diriladi, qirqilmaydi */
  fitImage: z.boolean(),
  /** Qator sahifasi qanday ochiladi */
  openIn: z.enum(OPEN_MODES),
});
export type ViewSettings = z.infer<typeof viewSettings>;
export type DatabaseViewDto = ViewSettings & { id: string };
export const updateViewSchema = viewSettings.partial();
export type UpdateViewInput = z.infer<typeof updateViewSchema>;

export const LAYOUT_NAMES: Record<ViewLayout, string> = {
  table: 'Table',
  board: 'Board',
  calendar: 'Calendar',
  timeline: 'Timeline',
  list: 'List',
  gallery: 'Gallery',
};

export const defaultView = (layout: ViewLayout): ViewSettings => ({
  name: LAYOUT_NAMES[layout],
  layout,
  hidden: [],
  wrapped: layout === 'board' ? [TITLE_ID] : [],
  widths: {},
  filters: [],
  sorts: [],
  calculations: {},
  groupBy: null,
  groupOrder: [],
  hiddenGroups: [],
  collapsedGroups: [],
  hideEmptyGroups: false,
  colorColumns: true,
  hideCounts: false,
  dateBy: null,
  calendarRange: 'month',
  showWeekends: true,
  timelineScale: 'month',
  showTable: false,
  cardSize: 'medium',
  cardPreview: layout === 'gallery' ? 'content' : 'none',
  fitImage: false,
  openIn: layout === 'calendar' || layout === 'gallery' ? 'center' : 'side',
});

/** Id'ni klient beradi: qayta yuborilgan so'rov ikkinchi ko'rinish yaratmaydi. */
export const addViewSchema = z.object({
  id: idSchema,
  layout: z.enum(VIEW_LAYOUTS),
  name: nameSchema('Enter a view name').optional(),
  /** Shu ko'rinishning nusxasi */
  copyOf: idSchema.optional(),
});
export type AddViewInput = z.infer<typeof addViewSchema>;
export const moveViewSchema = z.object({ afterId: idSchema.nullable() });
export type MoveViewInput = z.infer<typeof moveViewSchema>;

/** Ustun kengligi va hisobi bittalab yoziladi, qolgan sozlamalar butunligicha almashadi. */
export const mergeView = <T extends ViewSettings>(view: T, changes: UpdateViewInput): T => ({
  ...view,
  ...changes,
  widths: { ...view.widths, ...changes.widths },
  calculations: { ...view.calculations, ...changes.calculations },
});

/** O'chirilgan variant filtrda qolsa, u hamma qatorni yashirib qo'yadi. */
export const withoutOption = <T extends ViewSettings>(view: T, optionId: string): T => {
  const without = (keys: string[]) => keys.filter((key) => key !== optionId);
  return {
    ...view,
    groupOrder: without(view.groupOrder),
    hiddenGroups: without(view.hiddenGroups),
    collapsedGroups: without(view.collapsedGroups),
    filters: view.filters.map((filter) =>
      Array.isArray(filter.value) ? { ...filter, value: without(filter.value) } : filter,
    ),
  };
};

/** Shu ustun bo'yicha guruhlash mumkin (Files va hisoblanadigan matnlardan tashqari hammasi). */
export const isGroupable = (type: PropertyType) => type !== 'files';
export const isDateType = (type: PropertyType) =>
  type === 'date' || type === 'created_time' || type === 'last_edited_time';

export type DatabaseSchemaDto = { properties: Property[]; views: DatabaseViewDto[] };
export type PersonDto = { id: string; name: string };
/** Qatorlar oddiy sahifa: sarlavhasi va tartibi sahifalar ro'yxatida, bu yerda faqat qiymatlari. */
export type DatabaseDto = DatabaseSchemaDto & {
  values: Record<string, RowValues>;
  /** Shu database'da ko'rinadigan odamlarning ismi, id'si bo'yicha */
  people: Record<string, string>;
  /** Files ustunlaridagi fayllar, id'si bo'yicha */
  files: Record<string, FileDto>;
};
