import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { PageDto } from '@nova/shared';
import { Changes } from '../../../shared/application/changes.js';
import { RuleViolationError } from '../../../shared/domain/domain-error.js';
import { rootAccess } from '../domain/access.js';
import { copyTitle } from '../domain/copy-title.js';
import { grantAll, GrantRepository } from '../domain/grant.repository.js';
import { slotAfter, slotAtEnd } from '../domain/ordering.js';
import type { Page } from '../domain/page.js';
import { PageRepository } from '../domain/page.repository.js';
import { AccessKeeperService } from './access-keeper.service.js';
import { type OpenedPage, PageAccessService } from './page-access.service.js';
import { PagePlacementService } from './page-placement.service.js';

const MAX_PAGES = 5_000;

export type CopySource = { workspaceId: string; pages: Page[]; ids: string[] };

/** Sahifalar daraxtining nusxasi. Mazmuni, jadvali va fayllarini `duplicate` moduli qo'shadi. */
@Injectable()
export class PageCopyService {
  constructor(
    @Inject(PageRepository) private readonly pages: PageRepository,
    @Inject(GrantRepository) private readonly grants: GrantRepository,
    @Inject(PageAccessService) private readonly access: PageAccessService,
    @Inject(PagePlacementService) private readonly placement: PagePlacementService,
    @Inject(AccessKeeperService) private readonly keeper: AccessKeeperService,
    @Inject(Changes) private readonly changes: Changes,
  ) {}

  /** Sahifa va uning shu odam ochib bora oladigan ichi, ota doim bolasidan oldin. */
  async source(id: string, userId: string): Promise<CopySource> {
    const { page } = await this.openCopyable(id, userId);
    const visible = new Set((await this.access.subtree(id, userId)).map((dto) => dto.id));
    const below = (await this.pages.activeSubtree(id)).filter((p) => visible.has(p.snapshot.id));
    const pages = [page];
    for (const parent of pages) {
      pages.push(...below.filter((child) => child.snapshot.parentId === parent.snapshot.id));
    }
    if (pages.length > MAX_PAGES) {
      throw new RuleViolationError('There are too many pages inside to duplicate');
    }
    return {
      workspaceId: page.snapshot.workspaceId,
      pages,
      ids: pages.map((p) => p.snapshot.id),
    };
  }

  /** Nusxani aslidan keyin joylaydi. Qaytadi: eski id → yangi id. Tranzaksiya ichida chaqiriladi. */
  async add(
    { workspaceId, pages, ids: [rootId] }: CopySource,
    files: Map<string, string>,
    userId: string,
  ): Promise<Map<string, string>> {
    await this.pages.lockTree(workspaceId);
    const { page, path, viewer, dto } = await this.openCopyable(rootId!, userId);
    const { email } = await this.access.requireViewer(workspaceId, userId);
    const { parentId } = dto;
    const siblings = (await this.pages.listActive(workspaceId)).filter(
      (other) => other.snapshot.parentId === parentId,
    );
    const position = await this.placement.takeSlot(workspaceId, parentId, (slots) =>
      slots.some((slot) => slot.id === rootId) ? slotAfter(slots, rootId!) : slotAtEnd(slots),
    );
    const root = {
      parentId,
      position,
      title: copyTitle(
        page.snapshot.title,
        siblings.map((sibling) => sibling.snapshot.title),
      ),
      // Yopiq otasidan ajralgan nusxa ildizda hammaga ochilib qolmasin
      ...(parentId !== page.snapshot.parentId && {
        workspaceAccess: rootAccess(path.workspaceAccess),
      }),
    };

    const ids = new Map(pages.map((source) => [source.snapshot.id, randomUUID() as string]));
    const relinked = (value: string | null) => (value && files.get(value)) ?? value;
    const copies = pages.map((source) => {
      const { id, parentId: sourceParentId, icon, cover } = source.snapshot;
      return source.copy({
        id: ids.get(id)!,
        parentId: ids.get(sourceParentId ?? '') ?? null,
        icon: relinked(icon),
        cover: relinked(cover),
        createdBy: userId,
        ...(id === rootId && root),
      });
    });
    await this.pages.add(...copies);
    // Alohida sozlangan sahifani nusxa olgan odam boshqaradi, asl odamlarning huquqlari ko'chmaydi
    const restricted = copies.filter((copy) => copy.snapshot.workspaceAccess !== null);
    await this.grants.save(
      restricted.flatMap((copy) => grantAll(copy.snapshot.id, [email], 'full')),
    );
    await this.keeper.ensureManaged(workspaceId, viewer, ids.get(rootId!));
    this.changes.publish({ workspaceId, change: { kind: 'access' } });
    return ids;
  }

  async get(id: string, userId: string): Promise<PageDto> {
    return (await this.access.open(id, userId, 'view')).dto;
  }

  /** Otasi ko'rinmaydigan sahifaning nusxasi ildizga tushadi: `dto.parentId` u holda null. */
  private async openCopyable(id: string, userId: string): Promise<OpenedPage> {
    const opened = await this.access.open(id, userId, 'view');
    opened.page.assertActive();
    const { workspaceId } = opened.page.snapshot;
    await this.placement.assertTarget(opened.dto.parentId, workspaceId, userId);
    return opened;
  }
}
