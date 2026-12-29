import { Inject, Injectable } from '@nestjs/common';
import type { PropertyValue, RowValues } from '@nova/shared';
import { eq, sql } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import {
  databases,
  pageProperties,
  pages,
} from '../../../shared/infrastructure/database/schema.js';
import { Table } from '../domain/table.js';
import { type StoredValue, TableRepository } from '../domain/table.repository.js';

@Injectable()
export class DrizzleTableRepository extends TableRepository {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async find(databaseId: string): Promise<Table> {
    const [row] = await this.db.client
      .select()
      .from(databases)
      .where(eq(databases.pageId, databaseId));
    return row ? Table.restoreFrom(row) : Table.empty(databaseId);
  }

  async lock(databaseId: string, mode: 'read' | 'write'): Promise<Table> {
    // Qulflash uchun qator bo'lishi kerak
    await this.db.client
      .insert(databases)
      .values({ pageId: databaseId, ...Table.empty(databaseId).snapshot })
      .onConflictDoNothing();
    const [row] = await this.db.client
      .select()
      .from(databases)
      .where(eq(databases.pageId, databaseId))
      .for(mode === 'write' ? 'update' : 'share');
    return row ? Table.restoreFrom(row) : Table.empty(databaseId);
  }

  async save(databaseId: string, table: Table): Promise<void> {
    await this.db.client
      .update(databases)
      .set(table.snapshot)
      .where(eq(databases.pageId, databaseId));
  }

  async values(databaseId: string): Promise<Record<string, RowValues>> {
    const rows = await this.db.client
      .select({ id: pageProperties.pageId, values: pageProperties.values })
      .from(pageProperties)
      .innerJoin(pages, eq(pages.id, pageProperties.pageId))
      .where(eq(pages.parentId, databaseId));
    return Object.fromEntries(rows.map((row) => [row.id, row.values]));
  }

  async row(rowId: string): Promise<RowValues> {
    const [row] = await this.db.client
      .select({ values: pageProperties.values })
      .from(pageProperties)
      .where(eq(pageProperties.pageId, rowId));
    return row?.values ?? {};
  }

  async column(databaseId: string, propertyId: string): Promise<StoredValue[]> {
    const rows = await this.db.client
      .select({
        rowId: pages.id,
        value: sql<PropertyValue | null>`${pageProperties.values} -> ${propertyId}`,
      })
      .from(pages)
      .leftJoin(pageProperties, eq(pageProperties.pageId, pages.id))
      .where(eq(pages.parentId, databaseId))
      .orderBy(pages.position, pages.id);
    return rows.map(({ rowId, value }) => ({ rowId, value: value ?? undefined }));
  }

  async setColumn(propertyId: string, values: StoredValue[]): Promise<void> {
    if (values.length === 0) return;
    const ids = sql.param(values.map((v) => v.rowId));
    const cells = sql.param(
      values.map((v) => JSON.stringify(v.value === undefined ? {} : { [propertyId]: v.value })),
    );
    await this.db.client.execute(sql`
      insert into page_properties as cells (page_id, values)
      select id, cell::jsonb from unnest(${ids}::uuid[], ${cells}::text[]) as fresh(id, cell)
      on conflict (page_id) do update set values = (cells.values - ${propertyId}::text) || excluded.values`);
  }

  async setValues(rowId: string, values: Record<string, PropertyValue | null>): Promise<void> {
    const entries = Object.entries(values);
    const cleared = sql.param(entries.filter(([, value]) => value === null).map(([id]) => id));
    const written = JSON.stringify(
      Object.fromEntries(entries.filter(([, value]) => value !== null)),
    );
    await this.db.client.execute(sql`
      insert into page_properties as cells (page_id, values) values (${rowId}, ${written}::jsonb)
      on conflict (page_id) do update
      set values = (cells.values - ${cleared}::text[]) || excluded.values`);
  }

  async findMany(pageIds: string[]): Promise<Map<string, Table>> {
    const rows = await this.db.client
      .select()
      .from(databases)
      .where(sql`${databases.pageId} = any(${sql.param(pageIds)}::uuid[])`);
    return new Map(rows.map((row) => [row.pageId, Table.restoreFrom(row)]));
  }

  async valuesOf(rowIds: string[]): Promise<Map<string, RowValues>> {
    const rows = await this.db.client
      .select()
      .from(pageProperties)
      .where(sql`${pageProperties.pageId} = any(${sql.param(rowIds)}::uuid[])`);
    return new Map(rows.map((row) => [row.pageId, row.values]));
  }

  async addRows(rows: { rowId: string; values: RowValues }[]): Promise<void> {
    if (rows.length === 0) return;
    const ids = sql.param(rows.map((row) => row.rowId));
    const values = sql.param(rows.map((row) => JSON.stringify(row.values)));
    await this.db.client.execute(sql`
      insert into page_properties (page_id, values)
      select id, cells::jsonb from unnest(${ids}::uuid[], ${values}::text[]) as fresh(id, cells)`);
  }

  async copyReminders(copies: Map<string, string>, userId: string): Promise<void> {
    const ids = sql.param([...copies.keys()]);
    const copyIds = sql.param([...copies.values()]);
    await this.db.client.execute(sql`
      insert into reminders (page_id, property_id, remind_at, set_by)
      select copy.new_id, property_id, remind_at, ${userId}::uuid
      from reminders join unnest(${ids}::uuid[], ${copyIds}::uuid[]) as copy(id, new_id)
        on copy.id = reminders.page_id
      where sent_at is null`);
  }
}
