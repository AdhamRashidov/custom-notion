import type { MemberRole, WorkspaceRole } from '@nova/shared';

export const ROLES: [role: WorkspaceRole, label: string][] = [
  ['owner', 'Workspace owner'],
  ['member', 'Member'],
];

export const roleLabel = (role: MemberRole): string =>
  ROLES.find(([id]) => id === role)?.[1] ?? 'Guest';
