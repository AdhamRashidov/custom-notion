import type { PropertyValue, RowValues } from '@nova/shared';
import type { Table } from './table.js';

export type StoredValue = { rowId: string; value: PropertyValue | undefined };

export abstract class TableRepository {
  abstract find(databaseId: string): Promise<Table>;
  /**
   * Tranzaksiya oxirigacha qulflaydi. `write` ustunlarni o'zgartiradi, `read` esa katak yozilayotganda
   * ustun turi almashib ketmasligini kafolatlaydi (kataklar bir-birini kutmaydi).
   */
  abstract lock(databaseId: string, mode: 'read' | 'write'): Promise<Table>;
  abstract save(databaseId: string, table: Table): Promise<void>;
  /** Kamida bitta qiymati bor qatorlar. */
  abstract values(databaseId: string): Promise<Record<string, RowValues>>;
  /** Barcha qatorlarning (trash'dagilar ham) bitta ustundagi qiymati, jadvaldagi tartibda. */
  abstract column(databaseId: string, propertyId: string): Promise<StoredValue[]>;
  abstract setColumn(propertyId: string, values: StoredValue[]): Promise<void>;
  /** Faqat berilgan kataklarni yozadi; `null` katakni bo'shatadi. */
  abstract setValues(rowId: string, values: Record<string, PropertyValue | null>): Promise<void>;
}
