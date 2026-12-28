import type { WorkspaceRole } from '@nova/shared';
import type { Membership, Workspace } from './workspace.js';

export abstract class WorkspaceRepository {
  abstract create(workspace: Workspace, ownerId: string): Promise<void>;
  abstract rename(id: string, name: string): Promise<void>;
  abstract listForUser(userId: string): Promise<Membership[]>;
  abstract findRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null>;
}
