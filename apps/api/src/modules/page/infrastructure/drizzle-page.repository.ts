import { Inject, Injectable } from '@nestjs/common';
import type { UpdatePageInput } from '@nova/shared';
import { and, asc, eq, isNotNull, isNull, like, ne, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { files, pages, workspaces } from '../../../shared/infrastructure/database/schema.js';
import type { Sibling } from '../domain/ordering.js';
import { Page } from '../domain/page.js';
import { type GeneralAccess, PageRepository } from '../domain/page.repository.js';

/** Postgres bitta so'rovda 65 535 parametrdan ortig'ini olmaydi. */
const INSERT_BATCH = 1_000;

@Injectable()
export class DrizzlePageRepository extends PageRepository {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async lockTree(workspaceId: string): Promise<void> {
    await this.db.client
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .for('no key update');
  }

  async find(id: string): Promise<Page | null> {
    const [row] = await this.db.client.select().from(pages).where(eq(pages.id, id));
    return row ? Page.restoreFrom(row) : null;
  }

  async listActive(workspaceId: string): Promise<Page[]> {
    const rows = await this.db.client
      .select()
      .from(pages)
      .where(and(eq(pages.workspaceId, workspaceId), isNull(pages.trashedAt)))
      .orderBy(asc(pages.position), asc(pages.id));
    return rows.map((row) => Page.restoreFrom(row));
  }

  async listAll(workspaceId: string): Promise<Page[]> {
    const rows = await this.db.client
      .select()
      .from(pages)
      .where(eq(pages.workspaceId, workspaceId));
    return rows.map((row) => Page.restoreFrom(row));
  }

  async path(id: string): Promise<Page[]> {
    const rows = await this.db.client
      .select({ page: pages })
      .from(pages)
      .innerJoin(
        sql`(
          with recursive ancestors as (
            select id, parent_id, 0 as depth from pages where id = ${id}
            union all
            select p.id, p.parent_id, a.depth + 1 from pages p join ancestors a on p.id = a.parent_id
          )
          select id, depth from ancestors
        ) as ancestor`,
        sql`ancestor.id = ${pages.id}`,
      )
      .orderBy(sql`ancestor.depth`);
    return rows.map(({ page }) => Page.restoreFrom(page));
  }

  async activeSubtree(rootId: string): Promise<Page[]> {
    const rows = await this.db.client
      .select()
      .from(pages)
      .where(
        sql`${pages.id} in (
          with recursive subtree as (
            select id from pages where id = ${rootId} and trashed_at is null
            union all
            select p.id from pages p join subtree s on p.parent_id = s.id where p.trashed_at is null
          )
          select id from subtree
        )`,
      )
      .orderBy(asc(pages.position), asc(pages.id));
    return rows.map((row) => Page.restoreFrom(row));
  }

  siblings(workspaceId: string, parentId: string | null): Promise<Sibling[]> {
    return this.db.client
      .select({ id: pages.id, position: pages.position })
      .from(pages)
      .where(
        and(
          eq(pages.workspaceId, workspaceId),
          parentId ? eq(pages.parentId, parentId) : isNull(pages.parentId),
        ),
      )
      .orderBy(asc(pages.position), asc(pages.id));
  }

  async isInSubtree(rootId: string, pageId: string): Promise<boolean> {
    const result = await this.db.client.execute(sql`
      with recursive ancestors as (
        select id, parent_id from pages where id = ${pageId}
        union all
        select p.id, p.parent_id from pages p join ancestors a on p.id = a.parent_id
      )
      select 1 from ancestors where id = ${rootId}`);
    return result.rows.length > 0;
  }

  async add(...added: Page[]): Promise<void> {
    for (let i = 0; i < added.length; i += INSERT_BATCH) {
      const batch = added.slice(i, i + INSERT_BATCH);
      await this.db.client.insert(pages).values(batch.map((page) => page.snapshot));
    }
  }

  async hasImage(pageId: string, fileId: string): Promise<boolean> {
    const found = await this.db.client
      .select({ id: files.id })
      .from(files)
      .where(
        and(
          eq(files.id, fileId),
          eq(files.pageId, pageId),
          isNotNull(files.completedAt),
          like(files.mime, 'image/%'),
        ),
      );
    return found.length > 0;
  }

  async edit(
    id: string,
    { title, icon, kind, cover, coverPosition }: UpdatePageInput,
    updatedBy: string,
  ): Promise<Page | null> {
    const [row] = await this.db.client
      .update(pages)
      .set({ title, icon, kind, cover, coverPosition, updatedBy, updatedAt: new Date() })
      .where(and(eq(pages.id, id), isNull(pages.trashedAt)))
      .returning();
    return row ? Page.restoreFrom(row) : null;
  }

  async setAccess(id: string, access: GeneralAccess): Promise<void> {
    if (Object.values(access).every((value) => value === undefined)) return;
    await this.db.client.update(pages).set(access).where(eq(pages.id, id));
  }

  async place(id: string, parentId: string | null, position: string): Promise<void> {
    await this.db.client.update(pages).set({ parentId, position }).where(eq(pages.id, id));
  }

  async renumber(siblings: Sibling[]): Promise<void> {
    const ids = sql.param(siblings.map((s) => s.id));
    const positions = sql.param(siblings.map((s) => s.position));
    await this.db.client.execute(sql`
      update pages set position = fresh.position
      from unnest(${ids}::uuid[], ${positions}::text[]) as fresh(id, position)
      where pages.id = fresh.id`);
  }

  /** Ilgari alohida o'chirilgan bolalar o'z trash ildizini saqlab qoladi. */
  async trashSubtree(rootId: string): Promise<void> {
    await this.db.client.execute(sql`
      with recursive subtree as (
        select id from pages where id = ${rootId}
        union all
        select p.id from pages p join subtree s on p.parent_id = s.id where p.trashed_at is null
      )
      update pages set trashed_at = now(), trashed_root_id = ${rootId}
      where id in (select id from subtree)`);
  }

  async restoreSubtree(rootId: string): Promise<void> {
    await this.db.client
      .update(pages)
      .set({ trashedAt: null, trashedRootId: null })
      .where(eq(pages.trashedRootId, rootId));
  }

  async trashedWith(rootId: string): Promise<Page[]> {
    const rows = await this.db.client.select().from(pages).where(eq(pages.trashedRootId, rootId));
    return rows.map((row) => Page.restoreFrom(row));
  }

  async splitTrash(id: string): Promise<void> {
    await this.db.client.execute(sql`
      with recursive subtree as (
        select id, trashed_root_id from pages where id = ${id}
        union all
        select p.id, p.trashed_root_id from pages p
        join subtree s on p.parent_id = s.id and p.trashed_root_id = s.trashed_root_id
      )
      update pages set trashed_root_id = ${id} where id in (select id from subtree)`);
  }

  async separatelyTrashedUnder(rootId: string): Promise<string[]> {
    const parent = alias(pages, 'parent');
    const rows = await this.db.client
      .select({ id: pages.id })
      .from(pages)
      .innerJoin(parent, eq(parent.id, pages.parentId))
      .where(and(eq(parent.trashedRootId, rootId), ne(pages.trashedRootId, rootId)))
      .orderBy(asc(pages.position), asc(pages.id));
    return rows.map((row) => row.id);
  }

  async remove(id: string): Promise<void> {
    await this.db.client.delete(pages).where(eq(pages.id, id));
  }
}
