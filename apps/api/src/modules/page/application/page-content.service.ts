import { Inject, Injectable } from '@nestjs/common';
import { allows, type LiveMode, type PagePreviews } from '@nova/shared';
import { copyContent } from '../domain/copy-content.js';
import {
  PageContentRepository,
  type SavedContent,
  type StoredContent,
} from '../domain/page-content.repository.js';
import { previewOf } from '../domain/preview.js';
import { PageAccessService } from './page-access.service.js';

export type ContentAccess = {
  workspaceId: string;
  mode: LiveMode;
  /** Faqat havola orqali o'qiydi: sahifadagi odamlarni ko'rmaydi va ularga ko'rinmaydi */
  viaWeb: boolean;
};

type Flush = (pageIds: string[]) => Promise<unknown>;

/** Sahifa matni. Ruxsat `access` da, ochilgan hujjatni birga tahrirlashni esa `live` moduli yuritadi. */
@Injectable()
export class PageContentService {
  private readonly flushes: Flush[] = [];

  constructor(
    @Inject(PageContentRepository) private readonly contents: PageContentRepository,
    @Inject(PageAccessService) private readonly pages: PageAccessService,
  ) {}

  async access(pageId: string, userId: string | null): Promise<ContentAccess> {
    const { page, access, viaWeb } = await this.pages.open(pageId, userId, 'view');
    const canWrite = allows(access.level, 'content');
    const mode = !canWrite ? 'view' : page.isTrashed ? 'frozen' : 'edit';
    return { workspaceId: page.snapshot.workspaceId, mode, viaWeb };
  }

  /** Ochiq turgan sahifaning hali yozilmagan matnini bazaga tushiradigan amal. */
  onFlush(flush: Flush): void {
    this.flushes.push(flush);
  }

  /** Sahifalar matnining nusxasi. `files`: nusxalangan fayllar, eski id → yangi id. */
  async copies(pageIds: string[], files: Map<string, string>): Promise<Map<string, Uint8Array>> {
    const states = await this.latest(pageIds);
    return new Map([...states].map(([id, state]) => [id, copyContent(state, files)]));
  }

  /** `parentId` ichidagi, shu odamga ochiq sahifalar matnining boshi. */
  async previews(parentId: string, ids: string[], userId: string | null): Promise<PagePreviews> {
    const wanted = new Set(ids);
    const visible = (await this.pages.subtree(parentId, userId))
      .filter((page) => page.parentId === parentId && wanted.has(page.id))
      .map(({ id }) => id);
    const states = await this.latest(visible);
    return Object.fromEntries([...states].map(([id, state]) => [id, previewOf(state)]));
  }

  private async latest(pageIds: string[]): Promise<Map<string, Uint8Array>> {
    await Promise.all(this.flushes.map((flush) => flush(pageIds)));
    return this.contents.loadMany(pageIds);
  }

  addMany(states: Map<string, Uint8Array>): Promise<void> {
    return this.contents.addMany(states);
  }

  load(pageId: string): Promise<StoredContent> {
    return this.contents.load(pageId);
  }

  save(
    pageId: string,
    content: StoredContent,
    editedBy: string | null,
  ): Promise<SavedContent | null> {
    return this.contents.save(pageId, content, editedBy);
  }
}
