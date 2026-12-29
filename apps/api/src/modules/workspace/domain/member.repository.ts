import type { InviteDto, MemberDto, MemberRole, WorkspaceRole } from '@nova/shared';

export type Invite = { workspaceId: string; email: string; role: MemberRole; invitedBy: string };
export type LinkedWorkspace = { id: string; name: string; memberCount: number };

export abstract class MemberRepository {
  /** Tranzaksiya oxirigacha a'zolar tarkibi o'zgarmaydi: oxirgi egasi yo'qolib qolmaydi. */
  abstract lock(workspaceId: string): Promise<void>;
  abstract list(workspaceId: string): Promise<MemberDto[]>;
  /** Allaqachon a'zo bo'lsa roli o'zgarmaydi, mehmon esa a'zoga aylanadi. */
  abstract add(workspaceId: string, userId: string, role: WorkspaceRole): Promise<void>;
  abstract setRole(workspaceId: string, userId: string, role: WorkspaceRole): Promise<void>;
  abstract remove(workspaceId: string, userId: string): Promise<void>;

  abstract listInvites(workspaceId: string): Promise<InviteDto[]>;
  /** Takror taklif rolni yangilaydi, lekin a'zolik taklifini mehmonlikka tushirmaydi. */
  abstract saveInvites(invites: Invite[]): Promise<void>;
  abstract removeInvite(workspaceId: string, inviteId: string): Promise<void>;
  /** Hisobi bor emaillarga yuborilgan takliflarni a'zolikka aylantiradi. */
  abstract acceptInvites(emails: string[]): Promise<void>;

  /**
   * Odamning sahifalardagi alohida huquqlarini olib tashlaydi. Faqat u boshqargan yopiq sahifalar
   * `heirEmail` ga o'tadi, aks holda ularni hech kim ocholmay qolardi.
   */
  abstract revokeGrants(workspaceId: string, email: string, heirEmail: string): Promise<void>;

  abstract inviteToken(workspaceId: string): Promise<string | null>;
  abstract setInviteToken(workspaceId: string, token: string | null): Promise<void>;
  abstract findByInviteToken(token: string): Promise<LinkedWorkspace | null>;
}
