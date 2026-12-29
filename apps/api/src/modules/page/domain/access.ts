import {
  ACCESS_LEVELS,
  type AccessLevel,
  type PageSection,
  type WorkspaceAccess,
} from '@nova/shared';
import type { Page } from './page.js';

export type Grant = { pageId: string; email: string; level: AccessLevel };
/** Workspace'dagi odam; begona yoki kirmagan bo'lsa null. */
export type Viewer = { email: string; isMember: boolean } | null;
export type PageAccess = { level: AccessLevel; section: PageSection };
export type InheritedGrant = Grant & { isOwn: boolean };

const highest = (levels: (AccessLevel | null)[]): AccessLevel | null =>
  ACCESS_LEVELS.findLast((level) => levels.includes(level)) ?? null;

/** Ildizda `full` sukutdagi holat: yozib qo'yilsa, keyin yopiq sahifa ichida ham ochiq qolardi. */
export const rootAccess = (access: WorkspaceAccess) => (access === 'full' ? null : access);

/**
 * Sahifaga ta'sir qiladigan sozlamalar. Yo'l sahifaning o'zidan ildizgacha boradi va "faqat taklif
 * qilinganlar" sahifasida uziladi: undan yuqoridagi huquqlar pastga o'tmaydi. Eng yaqin sozlama ustun.
 */
export class AccessPath {
  readonly pages: Page[];

  constructor(
    path: Page[],
    private readonly grantsOf: (pageId: string) => Grant[],
  ) {
    const boundary = path.findIndex((page) => page.snapshot.workspaceAccess === 'none');
    this.pages = boundary === -1 ? path : path.slice(0, boundary + 1);
  }

  /** Shu yo'ldagi yuqoriroq sahifaning o'z yo'li. */
  from(page: Page): AccessPath {
    return new AccessPath(this.pages.slice(this.pages.indexOf(page)), this.grantsOf);
  }

  /** Workspace a'zolarining huquqi qaysi sahifada belgilangan. */
  get workspaceSource(): Page | undefined {
    return this.pages.find((page) => page.snapshot.workspaceAccess !== null);
  }

  get workspaceAccess(): WorkspaceAccess {
    const source = this.workspaceSource;
    if (source) return source.snapshot.workspaceAccess!;
    // Yo'l ildizgacha yetmagan bo'lsa ma'lumot to'liq emas: ochib yubormaymiz
    return this.pages.at(-1)?.snapshot.parentId === null ? 'full' : 'none';
  }

  get webSource(): Page | undefined {
    return this.pages.find((page) => page.snapshot.webAccess);
  }

  /** Har bir odamning amaldagi (eng yaqin) huquqi. */
  get grants(): InheritedGrant[] {
    const nearest = new Map<string, InheritedGrant>();
    for (const [depth, page] of this.pages.entries()) {
      for (const grant of this.grantsOf(page.snapshot.id)) {
        if (!nearest.has(grant.email)) nearest.set(grant.email, { ...grant, isOwn: depth === 0 });
      }
    }
    return [...nearest.values()];
  }

  /** Workspace ichidagi huquq. Havola orqali ochiqlik (`webSource`) bunga kirmaydi. */
  resolve(viewer: Viewer): PageAccess | null {
    if (!viewer) return null;
    const { grants, workspaceAccess } = this;
    const own = grants.find((grant) => grant.email === viewer.email)?.level ?? null;
    const asMember = viewer.isMember && workspaceAccess !== 'none' ? workspaceAccess : null;
    const level = highest([own, asMember]);
    if (!level) return null;
    if (asMember) return { level, section: 'workspace' };
    return { level, section: viewer.isMember && grants.length === 1 ? 'private' : 'shared' };
  }
}

/** Bir nechta sahifaning huquqlari bitta o'qilgan ro'yxatdan hisoblanadi. */
export class AccessTree {
  private readonly pages: Map<string, Page>;
  private readonly grants = new Map<string, Grant[]>();

  constructor(pages: Page[], grants: Grant[]) {
    this.pages = new Map(pages.map((page) => [page.snapshot.id, page]));
    for (const grant of grants) {
      const list = this.grants.get(grant.pageId);
      if (list) list.push(grant);
      else this.grants.set(grant.pageId, [grant]);
    }
  }

  path(page: Page): AccessPath {
    const path: Page[] = [];
    let current: Page | undefined = page;
    while (current) {
      path.push(current);
      const { parentId }: { parentId: string | null } = current.snapshot;
      current = parentId ? this.pages.get(parentId) : undefined;
    }
    return new AccessPath(path, (pageId) => this.grants.get(pageId) ?? []);
  }
}
