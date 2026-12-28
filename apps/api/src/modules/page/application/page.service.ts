import { Inject, Injectable } from '@nestjs/common';
import type { CreatePageCommand, MovePageInput, PageDto, UpdatePageInput } from '@nova/shared';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { NotFoundError, RuleViolationError } from '../../../shared/domain/domain-error.js';
import { WorkspaceService } from '../../workspace/application/workspace.service.js';
import { type Sibling, type Slot, slotAfter, slotAtEnd } from '../domain/ordering.js';
import { Page, pageInTrashError } from '../domain/page.js';
import { PageRepository } from '../domain/page.repository.js';

function toDto(page: Page, isFavorite: boolean): PageDto {
  const s = page.snapshot;
  return {
    id: s.id,
    workspaceId: s.workspaceId,
    parentId: s.parentId,
    title: s.title,
    icon: s.icon,
    position: s.position,
    isFavorite,
    trashedAt: s.trashedAt?.toISOString() ?? null,
    trashedRootId: s.trashedRootId,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  };
}

@Injectable()
export class PageService {
  constructor(
    @Inject(PageRepository) private readonly pages: PageRepository,
    @Inject(WorkspaceService) private readonly workspaces: WorkspaceService,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  async list(workspaceId: string, userId: string): Promise<PageDto[]> {
    await this.workspaces.requireMember(workspaceId, userId);
    const views = await this.pages.listActive(workspaceId, userId);
    return views.map(({ page, isFavorite }) => toDto(page, isFavorite));
  }

  async listTrash(workspaceId: string, userId: string): Promise<PageDto[]> {
    await this.workspaces.requireMember(workspaceId, userId);
    return (await this.pages.listTrashRoots(workspaceId)).map((page) => toDto(page, false));
  }

  async get(id: string, userId: string): Promise<PageDto> {
    return this.view(await this.load(id, userId), userId);
  }

  async create(workspaceId: string, input: CreatePageCommand, userId: string): Promise<PageDto> {
    await this.workspaces.requireMember(workspaceId, userId);
    return this.uow.run(async () => {
      await this.pages.lockTree(workspaceId);
      await this.assertParent(input.parentId, workspaceId);
      const page = Page.create({
        ...input,
        workspaceId,
        position: await this.takeSlot(workspaceId, input.parentId, slotAtEnd),
        createdBy: userId,
      });
      await this.pages.add(page);
      return toDto(page, false);
    });
  }

  /** Daraxtga tegmaydi, shuning uchun `lockTree` navbatida kutmaydi. */
  async update(id: string, input: UpdatePageInput, userId: string): Promise<PageDto> {
    await this.load(id, userId);
    const page = await this.pages.edit(id, input);
    if (!page) throw pageInTrashError();
    return this.view(page, userId);
  }

  move(id: string, { parentId, afterId }: MovePageInput, userId: string): Promise<PageDto> {
    return this.change(id, userId, async (page) => {
      const { workspaceId, parentId: currentParentId } = page.snapshot;
      page.assertActive();
      if (afterId === id && parentId === currentParentId) return;
      await this.assertParent(parentId, workspaceId);
      if (parentId && (await this.pages.isInSubtree(id, parentId))) {
        throw new RuleViolationError('A page cannot be moved inside itself');
      }
      const position = await this.takeSlot(workspaceId, parentId, (siblings) =>
        slotAfter(
          siblings.filter((s) => s.id !== id),
          afterId,
        ),
      );
      await this.pages.place(id, parentId, position);
    });
  }

  trash(id: string, userId: string): Promise<PageDto> {
    return this.change(id, userId, async (page) => {
      page.assertActive();
      await this.pages.trashSubtree(id);
    });
  }

  /** Otasi hali ham trash'da bo'lsa, sahifa workspace ildiziga tiklanadi. */
  restore(id: string, userId: string): Promise<PageDto> {
    return this.change(id, userId, async (page) => {
      page.assertTrashRoot();
      await this.pages.restoreSubtree(id);
      const { parentId, workspaceId } = page.snapshot;
      const parent = parentId ? await this.pages.find(parentId) : null;
      if (parent?.isTrashed) await this.placeAtRoot(id, workspaceId);
    });
  }

  /** Ostidagi alohida o'chirilgan sahifalar birga yo'qolmaydi: Trash'da mustaqil qoladi. */
  remove(id: string, userId: string): Promise<void> {
    return this.withTreeLock(id, userId, async (page) => {
      page.assertTrashRoot();
      for (const orphanId of await this.pages.separatelyTrashedUnder(id)) {
        await this.placeAtRoot(orphanId, page.snapshot.workspaceId);
      }
      await this.pages.remove(id);
    });
  }

  async setFavorite(id: string, favorite: boolean, userId: string): Promise<PageDto> {
    const page = await this.load(id, userId);
    page.assertActive();
    await this.pages.setFavorite(id, userId, favorite);
    return toDto(page, favorite);
  }

  private change(
    id: string,
    userId: string,
    apply: (page: Page) => Promise<void>,
  ): Promise<PageDto> {
    return this.withTreeLock(id, userId, async (page) => {
      await apply(page);
      return this.view(await this.reload(id), userId);
    });
  }

  /** Ruxsatni tekshiradi, daraxtni qulflaydi va ishni sahifaning yangi holati ustida bajaradi. */
  private async withTreeLock<T>(
    id: string,
    userId: string,
    work: (page: Page) => Promise<T>,
  ): Promise<T> {
    const { workspaceId } = (await this.load(id, userId)).snapshot;
    return this.uow.run(async () => {
      await this.pages.lockTree(workspaceId);
      return work(await this.reload(id));
    });
  }

  /** Ro'yxatdan joy ajratadi va kerak bo'lsa qo'shnilarni qayta raqamlaydi. Faqat `lockTree` ostida. */
  private async takeSlot(
    workspaceId: string,
    parentId: string | null,
    findSlot: (siblings: Sibling[]) => Slot,
  ): Promise<string> {
    const slot = findSlot(await this.pages.siblings(workspaceId, parentId));
    if (slot.renumbered.length > 0) await this.pages.renumber(slot.renumbered);
    return slot.position;
  }

  private async placeAtRoot(id: string, workspaceId: string): Promise<void> {
    await this.pages.place(id, null, await this.takeSlot(workspaceId, null, slotAtEnd));
  }

  private async load(id: string, userId: string): Promise<Page> {
    const page = await this.reload(id);
    try {
      await this.workspaces.requireMember(page.snapshot.workspaceId, userId);
    } catch (cause) {
      if (cause instanceof NotFoundError) throw new NotFoundError('Page not found', { cause });
      throw cause;
    }
    return page;
  }

  private async reload(id: string): Promise<Page> {
    const page = await this.pages.find(id);
    if (!page) throw new NotFoundError('Page not found');
    return page;
  }

  private async view(page: Page, userId: string): Promise<PageDto> {
    return toDto(page, await this.pages.isFavorite(page.snapshot.id, userId));
  }

  private async assertParent(parentId: string | null, workspaceId: string): Promise<void> {
    if (!parentId) return;
    const parent = await this.pages.find(parentId);
    if (!parent || parent.snapshot.workspaceId !== workspaceId) {
      throw new NotFoundError('Parent page not found');
    }
    parent.assertActive();
  }
}
