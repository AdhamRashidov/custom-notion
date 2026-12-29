import type { Membership, Participant, Workspace } from './workspace.js';

export abstract class WorkspaceRepository {
  abstract create(workspace: Workspace, ownerId: string): Promise<void>;
  abstract rename(id: string, name: string): Promise<void>;
  abstract listForUser(userId: string): Promise<Membership[]>;
  abstract findParticipant(workspaceId: string, userId: string): Promise<Participant | null>;
}
