import {
  type PageDto,
  type Property,
  type PropertyValue,
  readValue,
  type RowValues,
  TITLE_ID,
  valueText,
} from '@nova/shared';
import { formatDate, toLocalMinute } from './dates';

/** Jadval qatori: sahifaning o'zi va ustunlardagi qiymatlari. */
export type Row = { page: PageDto; values: RowValues };

/** Sarlavha ham boshqa ustunlar kabi filtrlanadi va saralanadi. */
export const TITLE_PROPERTY: Property = { id: TITLE_ID, name: 'Name', type: 'text', options: [] };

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
  return readValue(property, values[property.id]);
}

/** Qiymatning ekrandagi matni. */
export function displayText(property: Property, value: PropertyValue | undefined): string {
  const isDate = typeof value === 'object' && !Array.isArray(value);
  return isDate ? formatDate(value) : valueText(property, value);
}
