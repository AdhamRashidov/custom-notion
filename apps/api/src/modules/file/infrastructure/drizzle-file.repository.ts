import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, isNotNull, isNull, lt, sql, sum } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import {
  fileChunks,
  files,
  pages,
  workspaces,
} from '../../../shared/infrastructure/database/schema.js';
import { UNKNOWN_TYPE } from '../domain/file-type.js';
import type { StoredFile } from '../domain/file.js';
import { FileRepository, type NewFile } from '../domain/file.repository.js';

@Injectable()
export class DrizzleFileRepository extends FileRepository {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async add(file: NewFile): Promise<void> {
    await this.db.client
      .insert(files)
      .values({ ...file, mime: UNKNOWN_TYPE })
      .onConflictDoNothing();
  }

  async find(id: string): Promise<StoredFile | null> {
    const [row] = await this.db.client.select().from(files).where(eq(files.id, id));
    return row ?? null;
  }

  async lock(id: string, mode: 'share' | 'update'): Promise<StoredFile | null> {
    const [row] = await this.db.client.select().from(files).where(eq(files.id, id)).for(mode);
    return row ?? null;
  }

  async hasChunk(id: string, index: number): Promise<boolean> {
    const found = await this.db.client
      .select({ index: fileChunks.index })
      .from(fileChunks)
      .where(chunkIs(id, index));
    return found.length > 0;
  }

  async addChunk(id: string, index: number, data: Uint8Array): Promise<void> {
    await this.db.client
      .insert(fileChunks)
      .values({ fileId: id, index, data })
      .onConflictDoNothing();
  }

  async countChunks(id: string): Promise<number> {
    const [row] = await this.db.client
      .select({ chunks: count() })
      .from(fileChunks)
      .where(eq(fileChunks.fileId, id));
    return row!.chunks;
  }

  async readChunk(id: string, index: number): Promise<Uint8Array> {
    const [row] = await this.db.client
      .select({ data: fileChunks.data })
      .from(fileChunks)
      .where(chunkIs(id, index));
    if (!row) throw new Error(`Fayl bo'lagi topilmadi: ${id}/${index}`);
    return row.data;
  }

  async finish(id: string, mime: string): Promise<void> {
    await this.db.client
      .update(files)
      .set({ mime, completedAt: new Date() })
      .where(eq(files.id, id));
  }

  async lockSpace(workspaceId: string): Promise<void> {
    await this.db.client.execute(
      sql`select 1 from ${workspaces} where ${workspaces.id} = ${workspaceId} for no key update`,
    );
  }

  async usedBytes(workspaceId: string): Promise<number> {
    const [row] = await this.db.client
      .select({ bytes: sum(files.size) })
      .from(files)
      .innerJoin(pages, eq(pages.id, files.pageId))
      .where(eq(pages.workspaceId, workspaceId));
    return Number(row?.bytes ?? 0);
  }

  async inPages(pageIds: string[], ids?: string[]): Promise<StoredFile[]> {
    return this.db.client
      .select()
      .from(files)
      .where(
        and(
          sql`${files.pageId} = any(${sql.param(pageIds)}::uuid[])`,
          ids && sql`${files.id} = any(${sql.param(ids)}::uuid[])`,
          isNotNull(files.completedAt),
        ),
      );
  }

  async addCopies(copies: Map<string, string>, uploadedBy: string): Promise<void> {
    const ids = sql.param([...copies.keys()]);
    const copyIds = sql.param([...copies.values()]);
    await this.db.client.execute(sql`
      insert into files (id, page_id, name, mime, size, uploaded_by)
      select copy.copy_id, page_id, name, mime, size, ${uploadedBy}::uuid
      from unnest(${ids}::uuid[], ${copyIds}::uuid[]) as copy(id, copy_id)
      join files on files.id = copy.id`);
  }

  async copyChunks(id: string, copyId: string): Promise<void> {
    await this.db.client.execute(sql`
      insert into file_chunks (file_id, index, data)
      select ${copyId}::uuid, index, data from file_chunks where file_id = ${id}`);
  }

  async assign(copies: { id: string; pageId: string }[]): Promise<void> {
    const ids = sql.param(copies.map((copy) => copy.id));
    const pageIds = sql.param(copies.map((copy) => copy.pageId));
    await this.db.client.execute(sql`
      update files set page_id = copy.page_id, completed_at = now()
      from unnest(${ids}::uuid[], ${pageIds}::uuid[]) as copy(id, page_id)
      where files.id = copy.id`);
  }

  async removeUnfinished(startedBefore: Date): Promise<void> {
    await this.db.client
      .delete(files)
      .where(and(isNull(files.completedAt), lt(files.createdAt, startedBefore)));
  }
}

const chunkIs = (id: string, index: number) =>
  and(eq(fileChunks.fileId, id), eq(fileChunks.index, index));
