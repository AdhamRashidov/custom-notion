import { Inject, Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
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

const INSERT_BATCH = 100;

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

  save(
    pageId: string,
    { state, version }: StoredContent,
    editedBy: string | null,
  ): Promise<SavedContent | null> {
    return this.uow.run(async () => {
      // Sahifa qatori qulflanadi: bir sahifani yozayotgan ikki jarayon navbat bilan o'tadi
      const updatedAt = new Date();
      const touched = await this.db.client
        .update(pages)
        .set({ updatedAt, updatedBy: editedBy ?? undefined })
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

  async loadMany(pageIds: string[]): Promise<Map<string, Uint8Array>> {
    const rows = await this.db.client
      .select()
      .from(pageContents)
      .where(sql`${pageContents.pageId} = any(${sql.param(pageIds)}::uuid[])`);
    const states = new Map<string, Uint8Array>();
    for (const { pageId, state, legacyBlocks } of rows) {
      states.set(pageId, state ?? (await initialContent(legacyBlocks)));
    }
    return states;
  }

  async addMany(states: Map<string, Uint8Array>): Promise<void> {
    const rows = [...states].map(([pageId, state]) => ({ pageId, state, version: 1 }));
    for (let i = 0; i < rows.length; i += INSERT_BATCH) {
      await this.db.client.insert(pageContents).values(rows.slice(i, i + INSERT_BATCH));
    }
  }
}
