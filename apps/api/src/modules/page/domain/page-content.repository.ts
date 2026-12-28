import type { ContentBlock, PageContentDto } from '@nova/shared';

export abstract class PageContentRepository {
  abstract find(pageId: string): Promise<PageContentDto | null>;
  /** Yangi versiyani qaytaradi; bazadagi versiya `version` dan farq qilsa hech narsa yozmaydi va null. */
  abstract save(pageId: string, blocks: ContentBlock[], version: number): Promise<number | null>;
}
