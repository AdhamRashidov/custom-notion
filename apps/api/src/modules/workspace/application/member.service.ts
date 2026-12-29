import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type {
  InviteInput,
  InviteLinkDto,
  InviteResultDto,
  MemberDto,
  MemberRole,
  MembersDto,
  PersonDto,
  UserDto,
  WorkspaceDto,
} from '@nova/shared';
import { Changes } from '../../../shared/application/changes.js';
import { RateLimiter } from '../../../shared/application/rate-limiter.js';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { WebUrl } from '../../../shared/application/web-url.js';
import { ForbiddenError, NotFoundError } from '../../../shared/domain/domain-error.js';
import { type LinkedWorkspace, MemberRepository } from '../domain/member.repository.js';
import { assertCanLoseOwner, handover, inviteLimit, isInviteToken } from '../domain/members.js';
import { canManageWorkspace, type Participant } from '../domain/workspace.js';
import { displayName, InvitationMailer } from './invitation-mailer.js';
import { inviteEmail } from './invite-email.js';
import { WorkspaceService } from './workspace.service.js';

/** Odam a'zolar safidan chiqdi yoki taklifi bekor bo'ldi. `heir`: uning ishini oladigan egasi. */
export type Departure = {
  workspaceId: string;
  email: string;
  heir: string;
  /** Workspace yopiladi, alohida ulashilgan sahifalari esa qoladi */
  staysAsGuest?: boolean;
};
type DepartureHandler = (departure: Departure) => Promise<void>;

export type DirectoryEntry = { name: string | null; role: MemberRole | 'pending' };

@Injectable()
export class MemberService {
  private readonly departureHandlers: DepartureHandler[] = [];

  constructor(
    @Inject(MemberRepository) private readonly members: MemberRepository,
    @Inject(WorkspaceService) private readonly workspaces: WorkspaceService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
    @Inject(InvitationMailer) private readonly invitations: InvitationMailer,
    @Inject(WebUrl) private readonly web: WebUrl,
    @Inject(Changes) private readonly changes: Changes,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  /** Boshqa modullar ketgan odamdan qolgan ma'lumotini shu yerda, o'sha tranzaksiyada tartiblaydi. */
  onDeparture(handler: DepartureHandler): void {
    this.departureHandlers.push(handler);
  }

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
    const joined = await this.memberEmails(workspaceId);
    const fresh = [...new Set(emails)].filter((email) => !joined.has(email));
    await this.limiter.consume(inviteLimit(inviter.id), fresh.length);
    await this.uow.run(async () => {
      await this.members.lock(workspaceId);
      await this.members.saveInvites(
        fresh.map((email) => ({ workspaceId, email, role, invitedBy: inviter.id })),
      );
      await this.members.acceptInvites(fresh);
      this.publish(workspaceId, fresh);
    });
    return { invited: fresh.length, emailed: await this.notify(workspaceId, fresh, inviter) };
  }

  async cancelInvite(workspaceId: string, inviteId: string, userId: string): Promise<void> {
    const { email: heir } = await this.requireOwner(workspaceId, userId);
    await this.uow.run(async () => {
      await this.members.lock(workspaceId);
      const invite = (await this.members.listInvites(workspaceId)).find((i) => i.id === inviteId);
      if (!invite) return;
      await this.members.removeInvite(workspaceId, inviteId);
      await this.depart({ workspaceId, email: invite.email, heir });
      this.publish(workspaceId);
    });
  }

  changeRole(workspaceId: string, memberId: string, role: MemberRole, userId: string) {
    return this.uow.run(async () => {
      await this.members.lock(workspaceId);
      await this.requireOwner(workspaceId, userId);
      const members = await this.members.list(workspaceId);
      if (role !== 'owner') assertCanLoseOwner(members, memberId);
      await this.members.setRole(workspaceId, memberId, role);
      if (role === 'guest') {
        await this.depart({ workspaceId, ...handover(members, memberId), staysAsGuest: true });
      }
      this.publish(workspaceId);
    });
  }

  /** O'zini chiqarish har kimga mumkin (Leave), boshqani esa faqat egasiga. */
  remove(workspaceId: string, memberId: string, userId: string): Promise<void> {
    return this.uow.run(async () => {
      await this.members.lock(workspaceId);
      if (memberId === userId) await this.workspaces.requireParticipant(workspaceId, userId);
      else await this.requireOwner(workspaceId, userId);
      const members = await this.members.list(workspaceId);
      assertCanLoseOwner(members, memberId);
      await this.members.remove(workspaceId, memberId);
      await this.depart({ workspaceId, ...handover(members, memberId) });
      this.publish(workspaceId);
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
    await this.uow.run(async () => {
      await this.members.lock(id);
      await this.members.add(id, userId, 'member');
      this.publish(id);
    });
    return this.workspaces.get(id, userId);
  }

  /** Yangi kirgan foydalanuvchini kutib turgan takliflarga qo'shadi. */
  acceptInvites(email: string): Promise<void> {
    return this.members.acceptInvites([email]);
  }

  /** Hisobi bor hamma: a'zolar va mehmonlar. */
  participants(workspaceId: string): Promise<MemberDto[]> {
    return this.members.list(workspaceId);
  }

  /** Faqat ismi: emailni ko'rishga huquqi yo'q odamga ham beriladi. */
  people(userIds: Iterable<string>): Promise<PersonDto[]> {
    return this.members.people([...new Set(userIds)]);
  }

  /** Workspace'dagi hamma: a'zolar, mehmonlar va hali kirmaganlar (`pending`). Kalit: email. */
  async directory(workspaceId: string): Promise<Map<string, DirectoryEntry>> {
    const [members, invites] = await Promise.all([
      this.members.list(workspaceId),
      this.members.listInvites(workspaceId),
    ]);
    return new Map<string, DirectoryEntry>([
      ...invites.map(({ email }) => [email, { name: null, role: 'pending' }] as const),
      ...members.map(({ email, name, role }) => [email.toLowerCase(), { name, role }] as const),
    ]);
  }

  /** Mehmonlarsiz. */
  async memberEmails(workspaceId: string): Promise<Set<string>> {
    const members = await this.members.list(workspaceId);
    return new Set(members.filter((m) => m.role !== 'guest').map((m) => m.email.toLowerCase()));
  }

  /** Bitta sahifa ochilgan odam; workspace'ning qolgan qismini ko'rmaydi. */
  async addGuests(workspaceId: string, emails: string[], invitedBy: string): Promise<void> {
    await this.members.saveInvites(
      emails.map((email) => ({ workspaceId, email, role: 'guest', invitedBy })),
    );
    await this.members.acceptInvites(emails);
  }

  /** Oxirgi sahifasi yopilgan mehmon ro'yxatda qolmaydi; a'zolarga tegmaydi. */
  async removeGuest(workspaceId: string, email: string): Promise<void> {
    const [members, invites] = await Promise.all([
      this.members.list(workspaceId),
      this.members.listInvites(workspaceId),
    ]);
    const guest = members.find((m) => m.role === 'guest' && m.email.toLowerCase() === email);
    if (guest) await this.members.remove(workspaceId, guest.id);
    const invite = invites.find((i) => i.role === 'guest' && i.email === email);
    if (invite) await this.members.removeInvite(workspaceId, invite.id);
  }

  /** `newcomers`: workspace ro'yxatida yangi qator paydo bo'ladigan odamlar. */
  private publish(workspaceId: string, newcomers?: string[]): void {
    this.changes.publish({ workspaceId, change: { kind: 'members' }, emails: newcomers });
  }

  private async depart(departure: Departure): Promise<void> {
    for (const handle of this.departureHandlers) await handle(departure);
  }

  private async requireOwner(workspaceId: string, userId: string): Promise<Participant> {
    const participant = await this.workspaces.requireParticipant(workspaceId, userId);
    if (!canManageWorkspace(participant.role)) {
      throw new ForbiddenError('Only workspace owners can do this');
    }
    return participant;
  }

  private async notify(workspaceId: string, emails: string[], inviter: UserDto): Promise<boolean> {
    const { name } = await this.workspaces.get(workspaceId, inviter.id);
    const url = this.web.to(`/w/${workspaceId}`);
    return this.invitations.send(
      emails.map((to) => inviteEmail({ to, inviter: displayName(inviter), workspace: name, url })),
    );
  }
}
