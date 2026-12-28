import type { WorkspaceRole } from '@nova/shared';

export const ROLES: [role: WorkspaceRole, label: string][] = [
  ['owner', 'Workspace owner'],
  ['member', 'Member'],
];
