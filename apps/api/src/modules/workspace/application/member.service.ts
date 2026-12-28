import { randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type {
  InviteInput,
  InviteLinkDto,
  InviteResultDto,
  MembersDto,
  UserDto,
  WorkspaceDto,
  WorkspaceRole,
} from '@nova/shared';
import { Mailer } from '../../../shared/application/mailer.js';
import { RateLimiter } from '../../../shared/application/rate-limiter.js';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { WebUrl } from '../../../shared/application/web-url.js';
import { ForbiddenError, NotFoundError } from '../../../shared/domain/domain-error.js';
import { type LinkedWorkspace, MemberRepository } from '../domain/member.repository.js';
import { assertCanLoseOwner, inviteLimit, isInviteToken } from '../domain/members.js';
import { canManageWorkspace } from '../domain/workspace.js';
import { inviteEmail } from './invite-email.js';
import { WorkspaceService } from './workspace.service.js';

@Injectable()
export class MemberService {
  private readonly logger = new Logger(MemberService.name);

  constructor(
    @Inject(MemberRepository) private readonly members: MemberRepository,
    @Inject(WorkspaceService) private readonly workspaces: WorkspaceService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
    @Inject(Mailer) private readonly mailer: Mailer,
    @Inject(WebUrl) private readonly web: WebUrl,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  /** Havola faqat uni boshqara oladigan egasiga ko'rinadi. */
  async list(workspaceId: string, userId: string): Promise<MembersDto> {
    const role = await this.workspaces.requireMember(workspaceId, userId);
    const [members, invites, inviteToken] = await Promise.all([
      this.members.list(workspaceId),
      this.members.listInvites(workspaceId),
      canManageWorkspace(role) ? this.members.inviteToken(workspaceId) : null,
    ]);
    return { members, invites, inviteToken };
  }

  /** Hisobi bor odam darrov a'zo bo'ladi, qolganlar shu email bilan birinchi marta kirganda. */
  async invite(
    workspaceId: string,
    { emails, role }: InviteInput,
    inviter: UserDto,
  ): Promise<InviteResultDto> {
    await this.requireOwner(workspaceId, inviter.id);
    const joined = new Set(
      (await this.members.list(workspaceId)).map((m) => m.email.toLowerCase()),
    );
    const fresh = [...new Set(emails)].filter((email) => !joined.has(email));
    await this.limiter.consume(inviteLimit(inviter.id), fresh.length);
    await this.uow.run(async () => {
      await this.members.saveInvites(
        fresh.map((email) => ({ workspaceId, email, role, invitedBy: inviter.id })),
      );
      await this.members.acceptInvites(fresh);
    });
    return { invited: fresh.length, emailed: await this.notify(workspaceId, fresh, inviter) };
  }

  async cancelInvite(workspaceId: string, inviteId: string, userId: string): Promise<void> {
    await this.requireOwner(workspaceId, userId);
    await this.members.removeInvite(workspaceId, inviteId);
  }

  changeRole(workspaceId: string, memberId: string, role: WorkspaceRole, userId: string) {
    return this.uow.run(async () => {
      await this.members.lock(workspaceId);
      await this.requireOwner(workspaceId, userId);
      const members = await this.members.list(workspaceId);
      if (role !== 'owner') assertCanLoseOwner(members, memberId);
      await this.members.setRole(workspaceId, memberId, role);
    });
  }

  /** O'zini chiqarish har kimga mumkin (Leave), boshqani esa faqat egasiga. */
  remove(workspaceId: string, memberId: string, userId: string): Promise<void> {
    return this.uow.run(async () => {
      await this.members.lock(workspaceId);
      if (memberId === userId) await this.workspaces.requireMember(workspaceId, userId);
      else await this.requireOwner(workspaceId, userId);
      assertCanLoseOwner(await this.members.list(workspaceId), memberId);
      await this.members.remove(workspaceId, memberId);
    });
  }

  /** Har yoqilganda yangi havola: eskisi tarqalib ketgan bo'lsa ishlamay qoladi. */
  async setLink(workspaceId: string, enabled: boolean, userId: string): Promise<InviteLinkDto> {
    await this.requireOwner(workspaceId, userId);
    const token = enabled ? randomBytes(24).toString('base64url') : null;
    await this.members.setInviteToken(workspaceId, token);
    return { inviteToken: token };
  }

  async preview(token: string): Promise<LinkedWorkspace> {
    const workspace = isInviteToken(token) ? await this.members.findByInviteToken(token) : null;
    if (!workspace) throw new NotFoundError('This invite link is no longer valid');
    return workspace;
  }

  async join(token: string, userId: string): Promise<WorkspaceDto> {
    const { id } = await this.preview(token);
    await this.members.add(id, userId, 'member');
    return this.workspaces.get(id, userId);
  }

  /** Yangi kirgan foydalanuvchini kutib turgan takliflarga qo'shadi. */
  acceptInvites(email: string): Promise<void> {
    return this.members.acceptInvites([email]);
  }

  private async requireOwner(workspaceId: string, userId: string): Promise<void> {
    const role = await this.workspaces.requireMember(workspaceId, userId);
    if (!canManageWorkspace(role)) throw new ForbiddenError('Only workspace owners can do this');
  }

  /** Xat ketmasa ham taklif amal qiladi, shuning uchun bu xato emas, natijada bildiriladi. */
  private async notify(workspaceId: string, emails: string[], inviter: UserDto): Promise<boolean> {
    const { name } = await this.workspaces.get(workspaceId, inviter.id);
    const url = this.web.to(`/w/${workspaceId}`);
    const results = await Promise.allSettled(
      emails.map((to) =>
        this.mailer.send(
          inviteEmail({ to, inviter: inviter.name || inviter.email, workspace: name, url }),
        ),
      ),
    );
    const failed = results.filter((r) => r.status === 'rejected');
    for (const { reason } of failed) this.logger.error(`Taklif xati ketmadi: ${String(reason)}`);
    return failed.length === 0;
  }
}
