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
    private readonly grantsOf: (pageId: string) => GrantsByEmail,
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
      for (const grant of this.grantsOf(page.snapshot.id).values()) {
        if (!nearest.has(grant.email)) nearest.set(grant.email, { ...grant, isOwn: depth === 0 });
      }
    }
    return [...nearest.values()];
  }

  /** Sahifani boshqara oladigan a'zo bormi. Mehmon hisobga kirmaydi: u workspace'dan tashqari odam. */
  isManagedBy(memberEmails: Set<string>): boolean {
    return (
      this.workspaceAccess === 'full' ||
      this.grants.some(({ email, level }) => level === 'full' && memberEmails.has(email))
    );
  }

  /** Workspace ichidagi huquq. Havola orqali ochiqlik (`webSource`) bunga kirmaydi. */
  resolve(viewer: Viewer): PageAccess | null {
    if (!viewer) return null;
    const { workspaceAccess } = this;
    const own = this.nearestLevel(viewer.email);
    const asMember = viewer.isMember && workspaceAccess !== 'none' ? workspaceAccess : null;
    const level = highest([own, asMember]);
    if (!level) return null;
    if (asMember) return { level, section: 'workspace' };
    const isAlone = viewer.isMember && !this.hasOthers(viewer.email);
    return { level, section: isAlone ? 'private' : 'shared' };
  }

  private nearestLevel(email: string): AccessLevel | null {
    for (const page of this.pages) {
      const grant = this.grantsOf(page.snapshot.id).get(email);
      if (grant) return grant.level;
    }
    return null;
  }

  private hasOthers(email: string): boolean {
    return this.pages.some(({ snapshot }) => {
      const grants = this.grantsOf(snapshot.id);
      return grants.size > (grants.has(email) ? 1 : 0);
    });
  }
}

type GrantsByEmail = ReadonlyMap<string, Grant>;
const NO_GRANTS: GrantsByEmail = new Map();

/** Bir nechta sahifaning huquqlari bitta o'qilgan ro'yxatdan hisoblanadi. */
export class AccessTree {
  private readonly pages: Map<string, Page>;
  private readonly grants = new Map<string, Map<string, Grant>>();

  constructor(pages: Page[], grants: Grant[]) {
    this.pages = new Map(pages.map((page) => [page.snapshot.id, page]));
    for (const grant of grants) this.add(grant);
  }

  add(grant: Grant): void {
    const list = this.grants.get(grant.pageId) ?? new Map<string, Grant>();
    this.grants.set(grant.pageId, list.set(grant.email, grant));
  }

  find(id: string | null): Page | undefined {
    return id ? this.pages.get(id) : undefined;
  }

  /** Sahifaning o'zidan ma'lum eng yuqori otasigacha. */
  line(page: Page): Page[] {
    const line: Page[] = [];
    let current: Page | undefined = page;
    while (current) {
      line.push(current);
      current = this.find(current.snapshot.parentId);
    }
    return line;
  }

  path(page: Page): AccessPath {
    return new AccessPath(this.line(page), (pageId) => this.grants.get(pageId) ?? NO_GRANTS);
  }
}
