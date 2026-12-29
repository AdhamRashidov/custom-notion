import { isDeepStrictEqual } from 'node:util';
import { Inject, Injectable } from '@nestjs/common';
import type {
  ContentBlock,
  PageContentDto,
  PageContentSavedDto,
  SavePageContentInput,
} from '@nova/shared';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { ConflictError } from '../../../shared/domain/domain-error.js';
import { PageContentRepository } from '../domain/page-content.repository.js';
import { PageService } from './page.service.js';

@Injectable()
export class PageContentService {
  constructor(
    @Inject(PageContentRepository) private readonly contents: PageContentRepository,
    @Inject(PageService) private readonly pages: PageService,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  async get(pageId: string, userId: string | null): Promise<PageContentDto> {
    await this.pages.get(pageId, userId);
    return (await this.contents.find(pageId)) ?? { blocks: [], version: 0 };
  }

  save(
    pageId: string,
    { blocks, version }: SavePageContentInput,
    userId: string,
  ): Promise<PageContentSavedDto> {
    return this.uow.run(async () => {
      // Ruxsat va trash tekshiruvi shu yerda; sahifaning tahrirlangan vaqti ham yangilanadi
      await this.pages.touch(pageId, userId, 'content');
      const saved = await this.contents.save(pageId, blocks, version);
      if (saved !== null) return { version: saved };
      if (await this.alreadySaved(pageId, blocks, version)) return { version: version + 1 };
      throw new ConflictError('This page was changed somewhere else');
    });
  }

  /** Avvalgi urinish yozilib, javobi yo'lda yo'qolgan bo'lsa, qayta yuborish konflikt emas. */
  private async alreadySaved(pageId: string, blocks: ContentBlock[], version: number) {
    const current = await this.contents.find(pageId);
    return current?.version === version + 1 && isDeepStrictEqual(current.blocks, blocks);
  }
}
