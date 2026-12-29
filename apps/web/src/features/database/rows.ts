import {
  type DatabaseDto,
  type PageDto,
  type Property,
  type PropertyValue,
  readValue,
  type RowValues,
  TITLE_ID,
  valueText,
  type ViewSettings,
} from '@nova/shared';
import { formatDate, toLocalMinute } from './dates';
import { NOBODY, type People } from './people';

/** Jadval qatori: sahifaning o'zi va ustunlardagi qiymatlari. */
export type Row = { page: PageDto; values: RowValues; files?: DatabaseDto['files'] };

/** Sarlavha ham boshqa ustunlar kabi filtrlanadi va saralanadi. */
export const TITLE_PROPERTY: Property = { id: TITLE_ID, name: 'Name', type: 'text', options: [] };

export const shownProperties = (properties: Property[], { hidden }: Pick<ViewSettings, 'hidden'>) =>
  properties.filter(({ id }) => !hidden.includes(id));

export const findProperty = (properties: Property[], id: string): Property | undefined =>
  id === TITLE_ID ? TITLE_PROPERTY : properties.find((p) => p.id === id);

const fromTimestamp = (iso: string): PropertyValue => ({
  start: toLocalMinute(new Date(iso)),
  end: null,
});

export function cellValue(property: Property, { page, values }: Row): PropertyValue | undefined {
  if (property.id === TITLE_ID) return page.title || undefined;
  if (property.type === 'created_time') return fromTimestamp(page.createdAt);
  if (property.type === 'last_edited_time') return fromTimestamp(page.updatedAt);
  if (property.type === 'created_by') return page.createdBy ? [page.createdBy] : undefined;
  if (property.type === 'last_edited_by') return page.updatedBy ? [page.updatedBy] : undefined;
  return readValue(property, values[property.id]);
}

export const isPeople = ({ type }: Property): boolean =>
  type === 'person' || type === 'created_by' || type === 'last_edited_by';

/** Qiymatning ekrandagi matni. Odamlar ustunida ismlar `nameOf` dan (`usePersonName`) olinadi. */
export function displayText(
  property: Property,
  value: PropertyValue | undefined,
  nameOf: People['nameOf'] = NOBODY.nameOf,
): string {
  if (Array.isArray(value) && isPeople(property)) return value.map(String).map(nameOf).join(', ');
  const isDate = typeof value === 'object' && !Array.isArray(value);
  return isDate ? formatDate(value, property) : valueText(property, value);
}

/** Katakning qidiriladigan va saralanadigan matni: fayllarda ularning nomlari. */
export function rowText(property: Property, row: Row, nameOf?: People['nameOf']): string {
  const value = cellValue(property, row);
  if (property.type !== 'files' || !Array.isArray(value))
    return displayText(property, value, nameOf);
  return value.map((id) => row.files?.[id]?.name ?? '').join(', ');
}
