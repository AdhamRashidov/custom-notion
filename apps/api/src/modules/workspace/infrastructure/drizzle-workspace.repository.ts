import { Inject, Injectable } from '@nestjs/common';
import type { WorkspaceRole } from '@nova/shared';
import { and, asc, eq } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { workspaceMembers, workspaces } from '../../../shared/infrastructure/database/schema.js';
import type { Membership, Workspace } from '../domain/workspace.js';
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

  async findRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null> {
    const [row] = await this.db.client
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(
        and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)),
      );
    return row?.role ?? null;
  }
}
