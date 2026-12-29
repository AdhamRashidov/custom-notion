import { randomUUID } from 'node:crypto';
import type { MemberRole } from '@nova/shared';

export type Workspace = { id: string; name: string };
/** Workspace'dagi odam: a'zo yoki mehmon. */
export type Participant = { email: string; role: MemberRole };
export type Membership = { workspace: Workspace; role: MemberRole; memberCount: number };

export function createWorkspace(name: string): Workspace {
  return { id: randomUUID(), name };
}

export function canManageWorkspace(role: MemberRole): boolean {
  return role === 'owner';
}
