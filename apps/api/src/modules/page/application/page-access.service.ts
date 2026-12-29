import { Inject, Injectable } from '@nestjs/common';
import { type AccessLevel, allows, type PageDto } from '@nova/shared';
import {
  ForbiddenError,
  NotFoundError,
  UnauthenticatedError,
} from '../../../shared/domain/domain-error.js';
import { WorkspaceService } from '../../workspace/application/workspace.service.js';
import { type AccessPath, AccessTree, type PageAccess, type Viewer } from '../domain/access.js';
import { GrantRepository } from '../domain/grant.repository.js';
import type { Page } from '../domain/page.js';
import { PageRepository } from '../domain/page.repository.js';
import { toDto } from './page-dto.js';

/** Ruxsat berilgan sahifa. `viaWeb`: faqat havola orqali ochiq, workspace'da bunga huquqi yo'q. */
export type OpenedPage = {
  page: Page;
  path: AccessPath;
  access: PageAccess;
  viaWeb: boolean;
  viewer: Viewer;
  dto: PageDto;
};

export type LocatedPage = {
  page: Page;
  path: AccessPath;
  parent: AccessPath | null;
  tree: AccessTree;
};

const PUBLIC_ACCESS: PageAccess = { level: 'view', section: 'shared' };

/** Sahifaga kim nima qila olishini hal qiladigan yagona joy. */
@Injectable()
export class PageAccessService {
  constructor(
    @Inject(PageRepository) private readonly pages: PageRepository,
    @Inject(GrantRepository) private readonly grants: GrantRepository,
    @Inject(WorkspaceService) private readonly workspaces: WorkspaceService,
  ) {}

  /** Ko'ra olmaydigan odamga 404 (mavjudligi oshkor bo'lmaydi), huquqi yetmasa 403. */
  async open(id: string, userId: string | null, needed: AccessLevel): Promise<OpenedPage> {
    const located = await this.find(id);
    if (!located) throw notVisible(userId);
    const { page, path, tree } = located;
    const viewer = await this.viewer(page.snapshot.workspaceId, userId);
    const own = path.resolve(viewer);
    // Trash'dagi sahifa havola orqali ochilmaydi, uni faqat o'z odamlari tiklash uchun ko'radi
    const access = own ?? (page.isTrashed ? null : this.accessOf(path, viewer));
    if (!access) throw notVisible(userId);
    if (!allows(access.level, needed)) {
      throw new ForbiddenError('You don’t have permission to do this');
    }
    const dto = toDto(page, path, access, (pageId) => {
      const other = tree.find(pageId);
      return other !== undefined && this.accessOf(tree.path(other), viewer) !== null;
    });
    return { page, path, access, viaWeb: !own, viewer, dto };
  }

  /** Workspace ro'yxatlari: faqat havola orqali ochiq sahifalar bunga kirmaydi. */
  async visible(workspaceId: string, userId: string, pages: Page[]): Promise<PageDto[]> {
    const viewer = await this.requireViewer(workspaceId, userId);
    const tree = new AccessTree(pages, await this.grants.forWorkspace(workspaceId));
    return this.project(tree, pages, (path) => path.resolve(viewer));
  }

  /** Sahifa bilan birga ochiladigan daraxt: ko'rinadigan eng yuqori otasidan pastdagi hammasi. */
  async surroundings(id: string, userId: string | null): Promise<PageDto[]> {
    const { viewer } = await this.open(id, userId, 'view');
    const above = await this.pages.path(id);
    const tree = new AccessTree(above, await this.grants.forPages(above.map(idOf)));
    const hidden = above.findIndex((page) => !this.accessOf(tree.path(page), viewer));
    return this.visibleSubtree(above.slice(0, hidden === -1 ? undefined : hidden), above, viewer);
  }

  /** Sahifa ostidagi, shu odamga ochiq sahifalar (o'zi bilan). */
  async subtree(id: string, userId: string | null): Promise<PageDto[]> {
    const { page, viewer } = await this.open(id, userId, 'view');
    return this.visibleSubtree([page], await this.pages.path(id), viewer);
  }

  private async visibleSubtree(
    visiblePath: Page[],
    above: Page[],
    viewer: Viewer,
  ): Promise<PageDto[]> {
    const below = await this.pages.activeSubtree(idOf(visiblePath.at(-1)!));
    const known = [...above, ...below];
    const tree = new AccessTree(known, await this.grants.forPages(known.map(idOf)));
    return this.project(tree, below, (path) => this.accessOf(path, viewer));
  }

  async locate(id: string): Promise<LocatedPage> {
    const located = await this.find(id);
    if (!located) throw new NotFoundError('Page not found');
    return located;
  }

  /** `below` ichidan ko'ruvchiga umuman yopiq sahifalar; yopiq sahifaning ichidagisi alohida sanalmaydi. */
  async hiddenIn(id: string, below: Page[], viewer: Viewer): Promise<string[]> {
    const known = [...(await this.pages.path(id)), ...below];
    const tree = new AccessTree(known, await this.grants.forPages(known.map(idOf)));
    const isHidden = (page?: Page) => page !== undefined && !tree.path(page).resolve(viewer);
    return below
      .filter((page) => isHidden(page) && !isHidden(tree.find(page.snapshot.parentId)))
      .map(idOf);
  }

  private async find(id: string): Promise<LocatedPage | null> {
    const pages = await this.pages.path(id);
    const [page, parent] = pages;
    if (!page) return null;
    const tree = new AccessTree(pages, await this.grants.forPages(pages.map(idOf)));
    return { page, tree, path: tree.path(page), parent: parent ? tree.path(parent) : null };
  }

  async requireViewer(workspaceId: string, userId: string): Promise<NonNullable<Viewer>> {
    const { email, role } = await this.workspaces.requireParticipant(workspaceId, userId);
    return { email, isMember: role !== 'guest' };
  }

  private async viewer(workspaceId: string, userId: string | null): Promise<Viewer> {
    const participant = userId ? await this.workspaces.findParticipant(workspaceId, userId) : null;
    return participant && { email: participant.email, isMember: participant.role !== 'guest' };
  }

  /** Workspace ichidagi huquq, u bo'lmasa havola orqali o'qish. */
  private accessOf(path: AccessPath, viewer: Viewer): PageAccess | null {
    return path.resolve(viewer) ?? (path.webSource ? PUBLIC_ACCESS : null);
  }

  private project(
    tree: AccessTree,
    pages: Page[],
    resolve: (path: AccessPath) => PageAccess | null,
  ): PageDto[] {
    const resolved = pages.flatMap((page) => {
      const path = tree.path(page);
      const access = resolve(path);
      return access ? [{ page, path, access }] : [];
    });
    const visibleIds = new Set(resolved.map(({ page }) => idOf(page)));
    return resolved.map(({ page, path, access }) =>
      toDto(page, path, access, (id) => visibleIds.has(id)),
    );
  }
}

const idOf = (page: Page) => page.snapshot.id;

/** Yo'q sahifa bilan yopiq sahifaning javobi bir xil: mavjudligi oshkor bo'lmaydi. */
const notVisible = (userId: string | null) =>
  userId ? new NotFoundError('Page not found') : new UnauthenticatedError('Please log in');
