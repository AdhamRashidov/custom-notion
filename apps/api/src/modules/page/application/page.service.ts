import { Inject, Injectable } from '@nestjs/common';
import {
  type AccessLevel,
  allows,
  type CreatePageCommand,
  type MovePageInput,
  type PageDto,
  type UpdatePageInput,
} from '@nova/shared';
import { Changes } from '../../../shared/application/changes.js';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { NotFoundError, RuleViolationError } from '../../../shared/domain/domain-error.js';
import { WorkspaceService } from '../../workspace/application/workspace.service.js';
import { grantAll, GrantRepository } from '../domain/grant.repository.js';
import { type Sibling, type Slot, slotAfter, slotAtEnd } from '../domain/ordering.js';
import { Page, pageInTrashError } from '../domain/page.js';
import { PageRepository } from '../domain/page.repository.js';
import { AccessKeeperService } from './access-keeper.service.js';
import { type OpenedPage, PageAccessService } from './page-access.service.js';

@Injectable()
export class PageService {
  constructor(
    @Inject(PageRepository) private readonly pages: PageRepository,
    @Inject(GrantRepository) private readonly grants: GrantRepository,
    @Inject(PageAccessService) private readonly access: PageAccessService,
    @Inject(AccessKeeperService) private readonly keeper: AccessKeeperService,
    @Inject(WorkspaceService) private readonly workspaces: WorkspaceService,
    @Inject(Changes) private readonly changes: Changes,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  async list(workspaceId: string, userId: string): Promise<PageDto[]> {
    return this.access.visible(workspaceId, userId, await this.pages.listActive(workspaceId));
  }

  /** O'zi o'chirilgan sahifalar; tiklashga huquqi yo'q odamga ko'rinmaydi. */
  async listTrash(workspaceId: string, userId: string): Promise<PageDto[]> {
    const all = await this.access.visible(
      workspaceId,
      userId,
      await this.pages.listAll(workspaceId),
    );
    return all
      .filter((page) => page.trashedRootId === page.id && allows(page.access, 'edit'))
      .sort((a, b) => b.trashedAt!.localeCompare(a.trashedAt!));
  }

  /** `userId: null` = kirmagan odam: faqat havola orqali ochiq sahifa. */
  async get(id: string, userId: string | null): Promise<PageDto> {
    return (await this.access.open(id, userId, 'view')).dto;
  }

  /** Sahifa atrofidagi, shu odamga ochiq daraxt. */
  surroundings(id: string, userId: string | null): Promise<PageDto[]> {
    return this.access.surroundings(id, userId);
  }

  /** Jadvalning shu odamga ochiq qatorlari. */
  async visibleChildIds(id: string, userId: string | null): Promise<Set<string>> {
    const pages = await this.access.subtree(id, userId);
    return new Set(pages.filter((page) => page.parentId === id).map((page) => page.id));
  }

  async create(workspaceId: string, input: CreatePageCommand, userId: string): Promise<PageDto> {
    const { email } = await this.access.requireViewer(workspaceId, userId);
    return this.uow.run(async () => {
      await this.pages.lockTree(workspaceId);
      await this.assertTarget(input.parentId, workspaceId, userId);
      const page = Page.create({
        ...input,
        isPrivate: input.isPrivate && input.parentId === null,
        workspaceId,
        position: await this.takeSlot(workspaceId, input.parentId, slotAtEnd),
        createdBy: userId,
      });
      const { id, workspaceAccess } = page.snapshot;
      await this.pages.add(page);
      if (workspaceAccess === 'none') await this.grants.save(grantAll(id, [email], 'full'));
      this.changes.publish({ workspaceId, change: { kind: 'pages' } });
      return this.get(id, userId);
    });
  }

  /** Daraxtga tegmaydi, shuning uchun `lockTree` navbatida kutmaydi. */
  async update(id: string, input: UpdatePageInput, userId: string): Promise<PageDto> {
    const { page, dto } = await this.access.open(id, userId, 'content');
    // Database'ning nomi ham, database'ga aylantirish ham uning tuzilishi
    const isStructure = input.kind !== undefined || page.snapshot.kind === 'database';
    if (isStructure) await this.access.open(id, userId, 'edit');
    return this.write(dto, input);
  }

  /** Sahifaga tegishli boshqa ma'lumot o'zgaryapti: huquqni tekshiradi, tahrirlangan vaqtni yangilaydi. */
  async touch(id: string, userId: string, needed: AccessLevel): Promise<PageDto> {
    return this.write((await this.access.open(id, userId, needed)).dto, {});
  }

  move(id: string, { parentId, afterId }: MovePageInput, userId: string): Promise<PageDto> {
    return this.change(id, userId, 'content', async ({ page, viewer, dto }) => {
      const { workspaceId, parentId: currentParentId } = page.snapshot;
      page.assertActive();
      if (afterId === id && parentId === currentParentId) return;
      // Otasi ko'rinmaydigan sahifa uning uchun allaqachon ildizda
      if (parentId === null && currentParentId !== null && dto.parentId === null) return;
      const isLeaving = parentId !== currentParentId;
      // Boshqa joyda huquqlar ham boshqa: ko'chirish Share bilan teng amal
      if (isLeaving) await this.access.open(id, userId, 'full');
      await this.assertTarget(parentId, workspaceId, userId);
      if (parentId && (await this.pages.isInSubtree(id, parentId))) {
        throw new RuleViolationError('A page cannot be moved inside itself');
      }
      if (isLeaving && !parentId) await this.keeper.detach(id);
      const position = await this.takeSlot(workspaceId, parentId, (siblings) =>
        slotAfter(
          siblings.filter((s) => s.id !== id),
          afterId,
        ),
      );
      await this.pages.place(id, parentId, position);
      if (!isLeaving) return;
      await this.keeper.absorb(id);
      await this.keeper.ensureManaged(workspaceId, viewer, id);
    });
  }

  /** Ichidagi, o'chirayotgan odamga ko'rinmaydigan sahifalar o'chmaydi: egalarida ildizga chiqadi. */
  trash(id: string, userId: string): Promise<PageDto> {
    return this.change(id, userId, 'edit', async ({ page, viewer }) => {
      page.assertActive();
      const below = await this.pages.activeSubtree(id);
      for (const hiddenId of await this.access.hiddenIn(id, below, viewer)) {
        await this.placeAtRoot(hiddenId, page.snapshot.workspaceId);
      }
      await this.pages.trashSubtree(id);
    });
  }

  /** Otasi hali ham trash'da bo'lsa, sahifa workspace ildiziga tiklanadi. */
  restore(id: string, userId: string): Promise<PageDto> {
    return this.change(id, userId, 'edit', async ({ page }) => {
      page.assertTrashRoot();
      await this.pages.restoreSubtree(id);
      const { parentId, workspaceId } = page.snapshot;
      const parent = parentId ? await this.pages.find(parentId) : null;
      if (parent?.isTrashed) await this.placeAtRoot(id, workspaceId);
    });
  }

  /** Alohida o'chirilgan va o'chiruvchiga ko'rinmaydigan ichki sahifalar Trash'da mustaqil qoladi. */
  remove(id: string, userId: string): Promise<void> {
    return this.withTreeLock(id, userId, 'full', async ({ page, viewer }) => {
      page.assertTrashRoot();
      const { workspaceId } = page.snapshot;
      const below = await this.pages.trashedWith(id);
      const hidden = await this.access.hiddenIn(id, below, viewer);
      for (const hiddenId of hidden) await this.pages.splitTrash(hiddenId);
      for (const orphanId of await this.pages.separatelyTrashedUnder(id)) {
        await this.placeAtRoot(orphanId, workspaceId);
      }
      const removed = await this.pages.trashedWith(id);
      const grants = await this.grants.forPages(removed.map((p) => p.snapshot.id));
      await this.pages.remove(id);
      await this.keeper.releaseGuests(
        workspaceId,
        grants.map((grant) => grant.email),
      );
    });
  }

  private change(
    id: string,
    userId: string,
    needed: AccessLevel,
    apply: (opened: OpenedPage) => Promise<void>,
  ): Promise<PageDto> {
    return this.withTreeLock(id, userId, needed, async (opened) => {
      await apply(opened);
      return this.get(id, userId);
    });
  }

  /** Ruxsatni tekshiradi, daraxtni qulflaydi va ishni sahifaning yangi holati ustida bajaradi. */
  private async withTreeLock<T>(
    id: string,
    userId: string,
    needed: AccessLevel,
    work: (opened: OpenedPage) => Promise<T>,
  ): Promise<T> {
    const { page } = await this.access.open(id, userId, needed);
    return this.uow.run(async () => {
      await this.pages.lockTree(page.snapshot.workspaceId);
      const result = await work(await this.access.open(id, userId, needed));
      // Joyi yoki trash holati o'zgarsa, kim nima qila olishi ham o'zgaradi
      this.changes.publish({ workspaceId: page.snapshot.workspaceId, change: { kind: 'access' } });
      return result;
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
    await this.keeper.detach(id);
    await this.pages.place(id, null, await this.takeSlot(workspaceId, null, slotAtEnd));
  }

  private async write(dto: PageDto, changes: UpdatePageInput): Promise<PageDto> {
    const page = await this.pages.edit(dto.id, changes);
    if (!page) throw pageInTrashError();
    const { workspaceId, kind, title, icon, updatedAt } = page.snapshot;
    this.changes.publish({ workspaceId, change: { kind: 'pages' } });
    return { ...dto, kind, title, icon, updatedAt: updatedAt.toISOString() };
  }

  /** Yangi joy: ildizga faqat a'zo qo'yadi, sahifa ichiga esa uni to'ldira oladigan odam. */
  private async assertTarget(
    parentId: string | null,
    workspaceId: string,
    userId: string,
  ): Promise<void> {
    if (!parentId) {
      await this.workspaces.requireMember(workspaceId, userId);
      return;
    }
    const { page } = await this.access.open(parentId, userId, 'content');
    if (page.snapshot.workspaceId !== workspaceId) throw new NotFoundError('Page not found');
    page.assertActive();
  }
}
