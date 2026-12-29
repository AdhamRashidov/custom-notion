import { Inject, Injectable } from '@nestjs/common';
import { allows, type LiveMode } from '@nova/shared';
import {
  PageContentRepository,
  type SavedContent,
  type StoredContent,
} from '../domain/page-content.repository.js';
import { PageAccessService } from './page-access.service.js';

export type ContentAccess = {
  workspaceId: string;
  mode: LiveMode;
  /** Faqat havola orqali o'qiydi: sahifadagi odamlarni ko'rmaydi va ularga ko'rinmaydi */
  viaWeb: boolean;
};

/** Sahifa matni. Ruxsat `access` da, ochilgan hujjatni birga tahrirlashni esa `live` moduli yuritadi. */
@Injectable()
export class PageContentService {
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

  load(pageId: string): Promise<StoredContent> {
    return this.contents.load(pageId);
  }

  save(pageId: string, content: StoredContent): Promise<SavedContent | null> {
    return this.contents.save(pageId, content);
  }
}
