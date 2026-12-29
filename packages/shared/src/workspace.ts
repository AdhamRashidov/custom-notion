import { z } from 'zod';
import { emailAddressSchema, nameSchema } from './primitives.js';

export const workspaceNameSchema = nameSchema('Enter a workspace name');

export const WORKSPACE_ROLES = ['owner', 'member'] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];
/** Mehmon workspace'ni emas, faqat o'ziga ochilgan sahifalarni ko'radi. */
export const MEMBER_ROLES = [...WORKSPACE_ROLES, 'guest'] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const workspaceInputSchema = z.object({
  name: workspaceNameSchema,
});
export type WorkspaceInput = z.infer<typeof workspaceInputSchema>;

export type WorkspaceDto = { id: string; name: string; role: MemberRole; memberCount: number };

const role = z.enum(WORKSPACE_ROLES);
export const inviteSchema = z.object({
  emails: z
    .array(emailAddressSchema)
    .min(1, 'Enter an email address')
    .max(20, 'Invite at most 20 people at a time'),
  role,
});
export type InviteInput = z.infer<typeof inviteSchema>;
export const memberRoleSchema = z.object({ role: z.enum(MEMBER_ROLES) });
export type MemberRoleInput = z.infer<typeof memberRoleSchema>;
export const inviteLinkSchema = z.object({ enabled: z.boolean() });
export type InviteLinkInput = z.infer<typeof inviteLinkSchema>;

export type MemberDto = { id: string; name: string; email: string; role: MemberRole };
export type InviteDto = { id: string; email: string; role: MemberRole };
export type InviteLinkDto = { inviteToken: string | null };
export type MembersDto = InviteLinkDto & { members: MemberDto[]; invites: InviteDto[] };
/** `emailed: false` = taklif amal qiladi, lekin xat ketmadi. */
export type InviteResultDto = { invited: number; emailed: boolean };
export type InvitePreviewDto = { id: string; name: string; memberCount: number };
