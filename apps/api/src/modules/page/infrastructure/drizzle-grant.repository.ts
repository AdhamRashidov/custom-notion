import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, getTableColumns, inArray, sql } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { pageGrants, pages } from '../../../shared/infrastructure/database/schema.js';
import type { Grant } from '../domain/access.js';
import { GrantRepository } from '../domain/grant.repository.js';

@Injectable()
export class DrizzleGrantRepository extends GrantRepository {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async forPages(pageIds: string[]): Promise<Grant[]> {
    if (pageIds.length === 0) return [];
    return this.db.client
      .select()
      .from(pageGrants)
      .where(inArray(pageGrants.pageId, pageIds))
      .orderBy(asc(pageGrants.email));
  }

  forWorkspace(workspaceId: string): Promise<Grant[]> {
    return this.inWorkspace(workspaceId);
  }

  async save(grants: Grant[]): Promise<void> {
    if (grants.length === 0) return;
    await this.db.client
      .insert(pageGrants)
      .values(grants)
      .onConflictDoUpdate({
        target: [pageGrants.pageId, pageGrants.email],
        set: { level: sql`excluded.level` },
      });
  }

  async remove(pageId: string, email: string): Promise<void> {
    await this.db.client
      .delete(pageGrants)
      .where(and(eq(pageGrants.pageId, pageId), eq(pageGrants.email, email)));
  }

  async removeEverywhere(workspaceId: string, email: string): Promise<void> {
    const inWorkspace = this.db.client
      .select({ id: pages.id })
      .from(pages)
      .where(eq(pages.workspaceId, workspaceId));
    await this.db.client
      .delete(pageGrants)
      .where(and(eq(pageGrants.email, email), inArray(pageGrants.pageId, inWorkspace)));
  }

  async hasAny(workspaceId: string, email: string): Promise<boolean> {
    return (await this.inWorkspace(workspaceId, email)).length > 0;
  }

  private async inWorkspace(workspaceId: string, email?: string): Promise<Grant[]> {
    return this.db.client
      .select(getTableColumns(pageGrants))
      .from(pageGrants)
      .innerJoin(pages, eq(pages.id, pageGrants.pageId))
      .where(
        and(eq(pages.workspaceId, workspaceId), email ? eq(pageGrants.email, email) : undefined),
      );
  }
}
