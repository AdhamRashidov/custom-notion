import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import {
  users,
  workspaceMembers,
  workspaces,
} from '../../../shared/infrastructure/database/schema.js';
import type { Membership, Participant, Workspace } from '../domain/workspace.js';
import { WorkspaceRepository } from '../domain/workspace.repository.js';
import { memberCount } from './member-count.js';

@Injectable()
export class DrizzleWorkspaceRepository extends WorkspaceRepository {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async create(workspace: Workspace, ownerId: string): Promise<void> {
    await this.db.client.insert(workspaces).values(workspace);
    await this.db.client
      .insert(workspaceMembers)
      .values({ workspaceId: workspace.id, userId: ownerId, role: 'owner' });
  }

  async rename(id: string, name: string): Promise<void> {
    await this.db.client.update(workspaces).set({ name }).where(eq(workspaces.id, id));
  }

  listForUser(userId: string): Promise<Membership[]> {
    return this.db.client
      .select({
        workspace: { id: workspaces.id, name: workspaces.name },
        role: workspaceMembers.role,
        memberCount,
      })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
      .where(eq(workspaceMembers.userId, userId))
      .orderBy(asc(workspaces.createdAt), asc(workspaces.id));
  }

  async findParticipant(workspaceId: string, userId: string): Promise<Participant | null> {
    const [row] = await this.db.client
      .select({ email: sql<string>`lower(${users.email})`, role: workspaceMembers.role })
      .from(workspaceMembers)
      .innerJoin(users, eq(users.id, workspaceMembers.userId))
      .where(
        and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)),
      );
    return row ?? null;
  }
}
