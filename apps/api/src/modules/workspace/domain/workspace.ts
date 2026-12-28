import { randomUUID } from 'node:crypto';
import type { WorkspaceRole } from '@nova/shared';

export type Workspace = { id: string; name: string };
export type Membership = { workspace: Workspace; role: WorkspaceRole; memberCount: number };

export function createWorkspace(name: string): Workspace {
  return { id: randomUUID(), name };
}

export function canManageWorkspace(role: WorkspaceRole): boolean {
  return role === 'owner';
}
