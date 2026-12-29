import { Inject, Injectable } from '@nestjs/common';
import type { PageDto } from '@nova/shared';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { FileService } from '../../file/application/file.service.js';
import { PageContentService } from '../../page/application/page-content.service.js';
import { PageCopyService } from '../../page/application/page-copy.service.js';
import { TableService } from '../../table/application/table.service.js';

/** Sahifani ichidagi hamma narsasi bilan nusxalaydi: matn, fayllar, jadval va ichki sahifalar. */
@Injectable()
export class DuplicateService {
  constructor(
    @Inject(PageCopyService) private readonly pages: PageCopyService,
    @Inject(PageContentService) private readonly contents: PageContentService,
    @Inject(FileService) private readonly files: FileService,
    @Inject(TableService) private readonly tables: TableService,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  async duplicate(id: string, userId: string): Promise<PageDto> {
    const source = await this.pages.source(id, userId);
    // Uzoq davom etadigan qismi daraxt qulfidan oldin: workspace'dagi boshqalar kutib qolmaydi
    const files = await this.files.copyAll(source.workspaceId, source.ids, userId);
    const contents = await this.contents.copies(source.ids, files);
    return this.uow.run(async () => {
      const ids = await this.pages.add(source, files, userId);
      const newId = (pageId: string) => ids.get(pageId)!;
      await this.contents.addMany(
        new Map([...contents].map(([pageId, state]) => [newId(pageId), state])),
      );
      await this.tables.copy(ids, files, userId);
      await this.files.assign(files, ids);
      return this.pages.get(newId(id), userId);
    });
  }
}
