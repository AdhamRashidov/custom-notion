import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../shared/domain/domain-error.js';
import { WorkspaceService } from '../../workspace/application/workspace.service.js';
import type { Sibling, Slot } from '../domain/ordering.js';
import { PageRepository } from '../domain/page.repository.js';
import { PageAccessService } from './page-access.service.js';

/** Daraxtdagi yangi joy: kim qayerga qo'ya oladi va u yer qanday kalit oladi. */
@Injectable()
export class PagePlacementService {
  constructor(
    @Inject(PageRepository) private readonly pages: PageRepository,
    @Inject(PageAccessService) private readonly access: PageAccessService,
    @Inject(WorkspaceService) private readonly workspaces: WorkspaceService,
  ) {}

  /** Ildizga faqat a'zo qo'yadi, sahifa ichiga esa uni to'ldira oladigan odam. */
  async assertTarget(parentId: string | null, workspaceId: string, userId: string): Promise<void> {
    if (!parentId) {
      await this.workspaces.requireMember(workspaceId, userId);
      return;
    }
    const { page } = await this.access.open(parentId, userId, 'content');
    if (page.snapshot.workspaceId !== workspaceId) throw new NotFoundError('Page not found');
    page.assertActive();
  }

  /** Ro'yxatdan joy ajratadi va kerak bo'lsa qo'shnilarni qayta raqamlaydi. Faqat `lockTree` ostida. */
  async takeSlot(
    workspaceId: string,
    parentId: string | null,
    findSlot: (siblings: Sibling[]) => Slot,
  ): Promise<string> {
    const slot = findSlot(await this.pages.siblings(workspaceId, parentId));
    if (slot.renumbered.length > 0) await this.pages.renumber(slot.renumbered);
    return slot.position;
  }
}
