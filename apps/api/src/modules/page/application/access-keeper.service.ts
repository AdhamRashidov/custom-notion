import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { RuleViolationError } from '../../../shared/domain/domain-error.js';
import { MemberService } from '../../workspace/application/member.service.js';
import { AccessTree, rootAccess, type Viewer } from '../domain/access.js';
import { GrantRepository } from '../domain/grant.repository.js';
import { PageRepository } from '../domain/page.repository.js';
import { PageAccessService } from './page-access.service.js';

/** Daraxt yoki a'zolar o'zgarganda huquqlar to'g'ri qolishini ta'minlaydi. Faqat `lockTree` ostida. */
@Injectable()
export class AccessKeeperService implements OnModuleInit {
  constructor(
    @Inject(PageAccessService) private readonly access: PageAccessService,
    @Inject(PageRepository) private readonly pages: PageRepository,
    @Inject(GrantRepository) private readonly grants: GrantRepository,
    @Inject(MemberService) private readonly members: MemberService,
  ) {}

  /** Ketgan odamning huquqlari olinadi, mehmonga o'tganniki qoladi. Boshqaruvsiz sahifalar egasiga o'tadi. */
  onModuleInit(): void {
    this.members.onDeparture(async ({ workspaceId, email, heir, staysAsGuest }) => {
      if (!staysAsGuest) await this.grants.removeEverywhere(workspaceId, email);
      await this.ensureManaged(workspaceId, { email: heir, isMember: true });
    });
  }

  /**
   * Sahifa otasidan ajralganda uni kim ko'rgan bo'lsa o'shalar ko'raveradi: meros huquqlar sahifaning
   * o'ziga yoziladi. Aks holda yopiq joydan chiqqan sahifa butun workspace'ga ochilib qolardi.
   */
  async detach(id: string): Promise<void> {
    const { path } = await this.access.locate(id);
    await this.pages.setAccess(id, {
      workspaceAccess: rootAccess(path.workspaceAccess),
      webAccess: path.webSource !== undefined,
    });
    await this.grants.save(path.grants.map(({ email, level }) => ({ pageId: id, email, level })));
  }

  /**
   * `detach` ning teskarisi: otasi baribir beradigan huquqlar sahifaning o'zidan olib tashlanadi. Aks
   * holda otadan olib tashlangan odam yoki yopilgan havola shu sahifada bildirmay qolib ketardi.
   * Boshqacha daraja esa ataylab berilgan: u o'chsa, ko'chirish odamning huquqini oshirib yuborardi.
   */
  async absorb(id: string): Promise<void> {
    const { page, path, parent } = await this.access.locate(id);
    const { workspaceAccess, webAccess } = page.snapshot;
    if (!parent || workspaceAccess === 'none') return;
    const memberEmails = await this.members.memberEmails(page.snapshot.workspaceId);
    for (const { email, level, isOwn } of path.grants) {
      const above = parent.resolve({ email, isMember: memberEmails.has(email) });
      if (isOwn && above?.level === level) await this.grants.remove(id, email);
    }
    await this.pages.setAccess(id, {
      workspaceAccess: workspaceAccess === parent.workspaceAccess ? null : workspaceAccess,
      webAccess: webAccess && !parent.webSource,
    });
  }

  /**
   * To'liq huquqli a'zosi qolmagan sahifalarni merosxo'rga beradi. `rootId` berilsa faqat shu sahifa
   * ichidagilarni. Mehmon merosxo'r bo'lolmaydi: u holda amalning o'zi rad etiladi.
   */
  async ensureManaged(workspaceId: string, heir: Viewer, rootId?: string): Promise<void> {
    const [pages, grants, memberEmails] = await Promise.all([
      this.pages.listAll(workspaceId),
      this.grants.forWorkspace(workspaceId),
      this.members.memberEmails(workspaceId),
    ]);
    const tree = new AccessTree(pages, grants);
    const affected = pages
      .map((page) => ({ page, line: tree.line(page) }))
      .filter(({ line }) => !rootId || line.some((p) => p.snapshot.id === rootId))
      .sort((a, b) => a.line.length - b.line.length); // ota avval: bolasi undan meros oladi
    for (const { page } of affected) {
      if (tree.path(page).isManagedBy(memberEmails)) continue;
      if (!heir?.isMember) {
        throw new RuleViolationError('A workspace member needs to keep full access to this page');
      }
      const grant = { pageId: page.snapshot.id, email: heir.email, level: 'full' as const };
      tree.add(grant);
      await this.grants.save([grant]);
    }
  }

  /** Oxirgi sahifasi yopilgan mehmon workspace'da qolmaydi. */
  async releaseGuests(workspaceId: string, emails: Iterable<string>): Promise<void> {
    for (const email of new Set(emails)) {
      if (!(await this.grants.hasAny(workspaceId, email))) {
        await this.members.removeGuest(workspaceId, email);
      }
    }
  }
}
