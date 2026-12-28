import { Inject, Injectable } from '@nestjs/common';
import type { UpdatePageInput } from '@nova/shared';
import { and, asc, desc, eq, getTableColumns, isNotNull, isNull, ne, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { Database } from '../../../shared/infrastructure/database/database.js';
import {
  pageFavorites,
  pages,
  workspaces,
} from '../../../shared/infrastructure/database/schema.js';
import type { Sibling } from '../domain/ordering.js';
import { Page } from '../domain/page.js';
import { PageRepository, type PageView } from '../domain/page.repository.js';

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

  async listActive(workspaceId: string, userId: string): Promise<PageView[]> {
    const rows = await this.db.client
      .select({ page: getTableColumns(pages), favorite: pageFavorites.pageId })
      .from(pages)
      .leftJoin(
        pageFavorites,
        and(eq(pageFavorites.pageId, pages.id), eq(pageFavorites.userId, userId)),
      )
      .where(and(eq(pages.workspaceId, workspaceId), isNull(pages.trashedAt)))
      .orderBy(asc(pages.position), asc(pages.id));
    return rows.map((r) => ({ page: Page.restoreFrom(r.page), isFavorite: r.favorite !== null }));
  }

  async listTrashRoots(workspaceId: string): Promise<Page[]> {
    const rows = await this.db.client
      .select()
      .from(pages)
      .where(
        and(
          eq(pages.workspaceId, workspaceId),
          isNotNull(pages.trashedAt),
          eq(pages.trashedRootId, pages.id),
        ),
      )
      .orderBy(desc(pages.trashedAt));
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

  async add(page: Page): Promise<void> {
    await this.db.client.insert(pages).values(page.snapshot);
  }

  async edit(id: string, { title, icon }: UpdatePageInput): Promise<Page | null> {
    const [row] = await this.db.client
      .update(pages)
      .set({ title, icon, updatedAt: new Date() })
      .where(and(eq(pages.id, id), isNull(pages.trashedAt)))
      .returning();
    return row ? Page.restoreFrom(row) : null;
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

  async isFavorite(pageId: string, userId: string): Promise<boolean> {
    const rows = await this.db.client
      .select({ pageId: pageFavorites.pageId })
      .from(pageFavorites)
      .where(and(eq(pageFavorites.pageId, pageId), eq(pageFavorites.userId, userId)));
    return rows.length > 0;
  }

  async setFavorite(pageId: string, userId: string, favorite: boolean): Promise<void> {
    if (favorite) {
      await this.db.client.insert(pageFavorites).values({ pageId, userId }).onConflictDoNothing();
      return;
    }
    await this.db.client
      .delete(pageFavorites)
      .where(and(eq(pageFavorites.pageId, pageId), eq(pageFavorites.userId, userId)));
  }
}
