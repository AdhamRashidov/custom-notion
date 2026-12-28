import { Inject, Injectable } from '@nestjs/common';
import type { createPageSchema, MovePageInput, PageDto, UpdatePageInput } from '@nova/shared';
import type { z } from 'zod';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { NotFoundError, RuleViolationError } from '../../../shared/domain/domain-error.js';
import { WorkspaceService } from '../../workspace/application/workspace.service.js';
import { positionAfter, positionAtEnd } from '../domain/ordering.js';
import { Page } from '../domain/page.js';
import { PageRepository } from '../domain/page.repository.js';

type CreateCommand = z.output<typeof createPageSchema>;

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

  async create(workspaceId: string, input: CreateCommand, userId: string): Promise<PageDto> {
    await this.workspaces.requireMember(workspaceId, userId);
    return this.uow.run(async () => {
      await this.pages.lockTree(workspaceId);
      await this.assertParent(input.parentId, workspaceId);
      const siblings = await this.pages.siblings(workspaceId, input.parentId);
      const page = Page.create({
        ...input,
        workspaceId,
        position: positionAtEnd(siblings),
        createdBy: userId,
      });
      await this.pages.add(page);
      return toDto(page, false);
    });
  }

  update(id: string, input: UpdatePageInput, userId: string): Promise<PageDto> {
    return this.change(id, userId, async (page) => {
      page.edit(input);
      await this.pages.save(page);
    });
  }

  move(id: string, { parentId, afterId }: MovePageInput, userId: string): Promise<PageDto> {
    return this.change(id, userId, async (page) => {
      const { workspaceId } = page.snapshot;
      page.assertActive();
      await this.assertParent(parentId, workspaceId);
      if (parentId && (await this.pages.isInSubtree(id, parentId))) {
        throw new RuleViolationError('A page cannot be moved inside itself');
      }
      const siblings = await this.pages.siblings(workspaceId, parentId);
      const others = siblings.filter((s) => s.id !== id);
      page.place(parentId, positionAfter(others, afterId));
      await this.pages.save(page);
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
      if (!parent?.isTrashed) return;
      const restored = await this.reload(id);
      restored.place(null, positionAtEnd(await this.pages.siblings(workspaceId, null)));
      await this.pages.save(restored);
    });
  }

  async remove(id: string, userId: string): Promise<void> {
    const { workspaceId } = (await this.load(id, userId)).snapshot;
    await this.uow.run(async () => {
      await this.pages.lockTree(workspaceId);
      (await this.reload(id)).assertTrashRoot();
      await this.pages.remove(id);
    });
  }

  setFavorite(id: string, favorite: boolean, userId: string): Promise<PageDto> {
    return this.change(id, userId, async (page) => {
      page.assertActive();
      await this.pages.setFavorite(id, userId, favorite);
    });
  }

  /** Ruxsatni tekshiradi, daraxtni qulflaydi va o'zgarishni yangi holat ustida bajaradi. */
  private async change(
    id: string,
    userId: string,
    apply: (page: Page) => Promise<void>,
  ): Promise<PageDto> {
    const { workspaceId } = (await this.load(id, userId)).snapshot;
    return this.uow.run(async () => {
      await this.pages.lockTree(workspaceId);
      await apply(await this.reload(id));
      return this.view(await this.reload(id), userId);
    });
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
