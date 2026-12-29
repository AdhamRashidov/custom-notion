import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import * as Y from 'yjs';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { pageContents, pages } from '../../../shared/infrastructure/database/schema.js';
import {
  PageContentRepository,
  type SavedContent,
  type StoredContent,
} from '../domain/page-content.repository.js';
import { initialContent } from './initial-content.js';

@Injectable()
export class DrizzlePageContentRepository extends PageContentRepository {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {
    super();
  }

  async load(pageId: string): Promise<StoredContent> {
    const [row] = await this.db.client
      .select()
      .from(pageContents)
      .where(eq(pageContents.pageId, pageId));
    const state = row?.state ?? (await initialContent(row?.legacyBlocks));
    return { state, version: row?.version ?? 0 };
  }

  save(pageId: string, { state, version }: StoredContent): Promise<SavedContent | null> {
    return this.uow.run(async () => {
      // Sahifa qatori qulflanadi: bir sahifani yozayotgan ikki jarayon navbat bilan o'tadi
      const updatedAt = new Date();
      const touched = await this.db.client
        .update(pages)
        .set({ updatedAt })
        .where(eq(pages.id, pageId))
        .returning({ id: pages.id });
      if (touched.length === 0) return null;
      const current = await this.load(pageId);
      const merged = current.version === version ? state : Y.mergeUpdates([current.state, state]);
      const saved = { state: merged, version: current.version + 1 };
      await this.db.client
        .insert(pageContents)
        .values({ pageId, ...saved })
        .onConflictDoUpdate({ target: pageContents.pageId, set: saved });
      return { ...saved, updatedAt };
    });
  }
}
