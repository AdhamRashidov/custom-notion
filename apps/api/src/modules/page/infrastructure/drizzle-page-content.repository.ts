import { Inject, Injectable } from '@nestjs/common';
import type { ContentBlock, PageContentDto } from '@nova/shared';
import { and, eq } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { pageContents } from '../../../shared/infrastructure/database/schema.js';
import { PageContentRepository } from '../domain/page-content.repository.js';

@Injectable()
export class DrizzlePageContentRepository extends PageContentRepository {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async find(pageId: string): Promise<PageContentDto | null> {
    const [row] = await this.db.client
      .select({ blocks: pageContents.blocks, version: pageContents.version })
      .from(pageContents)
      .where(eq(pageContents.pageId, pageId));
    return row ?? null;
  }

  async save(pageId: string, blocks: ContentBlock[], version: number): Promise<number | null> {
    const next = version + 1;
    const written = { version: pageContents.version };
    const [row] =
      version === 0
        ? await this.db.client
            .insert(pageContents)
            .values({ pageId, blocks, version: next })
            .onConflictDoNothing()
            .returning(written)
        : await this.db.client
            .update(pageContents)
            .set({ blocks, version: next })
            .where(and(eq(pageContents.pageId, pageId), eq(pageContents.version, version)))
            .returning(written);
    return row?.version ?? null;
  }
}
