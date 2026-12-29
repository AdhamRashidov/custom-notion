import type { MemberRole, WorkspaceRole } from '@nova/shared';

export const ROLES: [role: WorkspaceRole, label: string][] = [
  ['owner', 'Workspace owner'],
  ['member', 'Member'],
];

export const MEMBER_ROLES: [role: MemberRole, label: string][] = [...ROLES, ['guest', 'Guest']];

export const roleLabel = (role: MemberRole): string => MEMBER_ROLES.find(([id]) => id === role)![1];
