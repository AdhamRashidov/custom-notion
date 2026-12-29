import { Inject, Injectable } from '@nestjs/common';
import type {
  AccessLevel,
  AccessSource,
  GeneralAccessInput,
  PersonAccessInput,
  ShareDto,
  SharePageInput,
  SharePageResultDto,
  UserDto,
} from '@nova/shared';
import { Changes } from '../../../shared/application/changes.js';
import { RateLimiter } from '../../../shared/application/rate-limiter.js';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { WebUrl } from '../../../shared/application/web-url.js';
import { ForbiddenError, RuleViolationError } from '../../../shared/domain/domain-error.js';
import { displayName, InvitationMailer } from '../../workspace/application/invitation-mailer.js';
import { MemberService } from '../../workspace/application/member.service.js';
import { type AccessPath, rootAccess, type Viewer } from '../domain/access.js';
import { grantAll, GrantRepository } from '../domain/grant.repository.js';
import type { Page } from '../domain/page.js';
import { PageRepository } from '../domain/page.repository.js';
import { shareLimit } from '../domain/share-limit.js';
import { AccessKeeperService } from './access-keeper.service.js';
import { type OpenedPage, PageAccessService } from './page-access.service.js';
import { shareEmail } from './share-email.js';

/** Share oynasi: sahifani kim ko'radi va nima qila oladi. */
@Injectable()
export class ShareService {
  constructor(
    @Inject(PageAccessService) private readonly access: PageAccessService,
    @Inject(AccessKeeperService) private readonly keeper: AccessKeeperService,
    @Inject(PageRepository) private readonly pages: PageRepository,
    @Inject(GrantRepository) private readonly grants: GrantRepository,
    @Inject(MemberService) private readonly members: MemberService,
    @Inject(InvitationMailer) private readonly invitations: InvitationMailer,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
    @Inject(WebUrl) private readonly web: WebUrl,
    @Inject(Changes) private readonly changes: Changes,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  async get(id: string, userId: string): Promise<ShareDto> {
    const opened = await this.access.open(id, userId, 'view');
    if (opened.viaWeb) throw new ForbiddenError('You don’t have permission to do this');
    return this.describe(id, opened.viewer);
  }

  /** Workspace'da yo'q odam mehmon bo'ladi; hisobi bo'lmasa shu email bilan birinchi kirganda. */
  async invite(
    id: string,
    { emails, level }: SharePageInput,
    inviter: UserDto,
  ): Promise<SharePageResultDto> {
    const invited = [...new Set(emails)];
    await this.access.open(id, inviter.id, 'full');
    await this.limiter.consume(shareLimit(inviter.id), invited.length);
    const { share, page } = await this.change(id, inviter.id, async ({ page, viewer }) => {
      const { workspaceId } = page.snapshot;
      const known = await this.members.directory(workspaceId);
      const strangers = invited.filter((email) => !known.has(email));
      if (strangers.length > 0 && !viewer?.isMember) {
        throw new ForbiddenError('Only workspace members can invite new people');
      }
      await this.members.addGuests(workspaceId, strangers, inviter.id);
      await this.grants.save(grantAll(id, invited, level));
    });
    return { share, emailed: await this.notify(page, invited, level, inviter) };
  }

  async configure(
    id: string,
    { workspace, web }: GeneralAccessInput,
    userId: string,
  ): Promise<ShareDto> {
    const { share } = await this.change(id, userId, async ({ page, path, viewer }) => {
      if (workspace === null && page.snapshot.parentId === null) {
        throw new RuleViolationError('This page has no parent page to follow');
      }
      const inheritsWeb = path.webSource !== undefined && path.webSource !== page;
      if (web === false && inheritsWeb && workspace !== 'none') {
        throw new RuleViolationError('A parent page is open to the web. Restrict this page first');
      }
      if (workspace === 'none') {
        // Yo'l shu yerda uziladi: ro'yxatda ko'ringan odamlar va o'zi huquqini yo'qotmaydi
        await this.grants.save(
          path.grants.map(({ email, level }) => ({ pageId: id, email, level })),
        );
        await this.grants.save(grantAll(id, [viewer!.email], 'full'));
      }
      const isRoot = page.snapshot.parentId === null;
      await this.pages.setAccess(id, {
        workspaceAccess: workspace && isRoot ? rootAccess(workspace) : workspace,
        webAccess: web,
      });
      if (workspace === null) await this.keeper.absorb(id);
    });
    return share;
  }

  async setPerson(
    id: string,
    { email, level }: PersonAccessInput,
    userId: string,
  ): Promise<ShareDto> {
    const { share } = await this.change(id, userId, async ({ page, path }) => {
      const grant = path.grants.find((g) => g.email === email);
      if (!grant) throw new RuleViolationError('Invite this person first');
      if (level) return this.grants.save([{ pageId: id, email, level }]);
      if (!grant.isOwn) {
        throw new RuleViolationError(
          'Their access comes from a parent page. Restrict this page first',
        );
      }
      await this.grants.remove(id, email);
      await this.keeper.releaseGuests(page.snapshot.workspaceId, [email]);
    });
    return share;
  }

  /** Qulf ostida o'zgartiradi va sahifa boshqaruvsiz qolmaganini tekshiradi. */
  private async change(
    id: string,
    userId: string,
    apply: (opened: OpenedPage) => Promise<void>,
  ): Promise<{ share: ShareDto; page: Page }> {
    const { page } = await this.access.open(id, userId, 'full');
    return this.uow.run(async () => {
      await this.pages.lockTree(page.snapshot.workspaceId);
      const opened = await this.access.open(id, userId, 'full');
      opened.page.assertActive();
      await apply(opened);
      const { path } = await this.access.locate(id);
      if (!path.isManagedBy(await this.members.memberEmails(page.snapshot.workspaceId))) {
        throw new RuleViolationError('A workspace member needs to keep full access to this page');
      }
      await this.keeper.ensureManaged(page.snapshot.workspaceId, opened.viewer, id);
      const share = await this.describe(id, opened.viewer);
      this.changes.publish({
        workspaceId: page.snapshot.workspaceId,
        change: { kind: 'access' },
        emails: share.people.map(({ email }) => email),
      });
      return { share, page: opened.page };
    });
  }

  private async describe(id: string, viewer: Viewer): Promise<ShareDto> {
    const { page, path } = await this.access.locate(id);
    const directory = await this.members.directory(page.snapshot.workspaceId);
    const sourceOf = (source: Page | undefined) => this.source(source, page, path, viewer);
    const canManage = path.resolve(viewer)?.level === 'full';
    const people = path.grants.map(({ email, level, pageId, isOwn }) => {
      const { name, role } = directory.get(email) ?? { name: null, role: 'pending' as const };
      const from = isOwn ? undefined : path.pages.find((p) => p.snapshot.id === pageId);
      return { email, name, role, level, source: sourceOf(from) };
    });
    return {
      workspace: { access: path.workspaceAccess, source: sourceOf(path.workspaceSource) },
      web: { enabled: path.webSource !== undefined, source: sourceOf(path.webSource) },
      isOverridden: page.snapshot.parentId !== null && page.snapshot.workspaceAccess !== null,
      // Yopiq sahifadan kelgan odamlarni faqat boshqaruvchi ko'radi
      people: people.filter(({ source }) => canManage || source?.title !== null),
    };
  }

  private source(
    source: Page | undefined,
    page: Page,
    path: AccessPath,
    viewer: Viewer,
  ): AccessSource | null {
    if (!source || source === page) return null;
    const visible = path.from(source).resolve(viewer) !== null;
    return { title: visible ? source.snapshot.title : null };
  }

  private notify(
    page: Page,
    emails: string[],
    level: AccessLevel,
    inviter: UserDto,
  ): Promise<boolean> {
    const { id, workspaceId, title } = page.snapshot;
    const url = this.web.to(`/w/${workspaceId}/p/${id}`);
    return this.invitations.send(
      emails
        .filter((to) => to !== inviter.email.toLowerCase())
        .map((to) =>
          shareEmail({ to, inviter: displayName(inviter), page: title || 'Untitled', level, url }),
        ),
    );
  }
}
