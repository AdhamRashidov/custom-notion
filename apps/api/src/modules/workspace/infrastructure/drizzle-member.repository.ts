import { Inject, Injectable } from '@nestjs/common';
import type { InviteDto, MemberDto, MemberRole, PersonDto, WorkspaceRole } from '@nova/shared';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import {
  users,
  workspaceInvites,
  workspaceMembers,
  workspaces,
} from '../../../shared/infrastructure/database/schema.js';
import {
  type Invite,
  type LinkedWorkspace,
  MemberRepository,
} from '../domain/member.repository.js';
import { memberCount } from './member-count.js';

const isMember = (workspaceId: string, userId: string) =>
  and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId));

@Injectable()
export class DrizzleMemberRepository extends MemberRepository {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async lock(workspaceId: string): Promise<void> {
    await this.db.client
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .for('no key update');
  }

  list(workspaceId: string): Promise<MemberDto[]> {
    return this.db.client
      .select({ id: users.id, name: users.name, email: users.email, role: workspaceMembers.role })
      .from(workspaceMembers)
      .innerJoin(users, eq(users.id, workspaceMembers.userId))
      .where(eq(workspaceMembers.workspaceId, workspaceId))
      .orderBy(asc(sql`lower(${users.name})`), asc(users.email));
  }

  async people(userIds: string[]): Promise<PersonDto[]> {
    if (userIds.length === 0) return [];
    return this.db.client
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(inArray(users.id, userIds));
  }

  async add(workspaceId: string, userId: string, role: WorkspaceRole): Promise<void> {
    await this.db.client
      .insert(workspaceMembers)
      .values({ workspaceId, userId, role })
      .onConflictDoUpdate({
        target: [workspaceMembers.workspaceId, workspaceMembers.userId],
        set: { role },
        setWhere: eq(workspaceMembers.role, 'guest'),
      });
  }

  async setRole(workspaceId: string, userId: string, role: MemberRole): Promise<void> {
    await this.db.client
      .update(workspaceMembers)
      .set({ role })
      .where(isMember(workspaceId, userId));
  }

  async remove(workspaceId: string, userId: string): Promise<void> {
    await this.db.client.delete(workspaceMembers).where(isMember(workspaceId, userId));
  }

  listInvites(workspaceId: string): Promise<InviteDto[]> {
    return this.db.client
      .select({
        id: workspaceInvites.id,
        email: workspaceInvites.email,
        role: workspaceInvites.role,
      })
      .from(workspaceInvites)
      .where(eq(workspaceInvites.workspaceId, workspaceId))
      .orderBy(asc(workspaceInvites.email));
  }

  async saveInvites(invites: Invite[]): Promise<void> {
    if (invites.length === 0) return;
    await this.db.client
      .insert(workspaceInvites)
      .values(invites)
      .onConflictDoUpdate({
        target: [workspaceInvites.workspaceId, workspaceInvites.email],
        set: {
          role: sql`case when excluded.role = 'guest' then ${workspaceInvites.role} else excluded.role end`,
          invitedBy: sql`excluded.invited_by`,
        },
      });
  }

  async removeInvite(workspaceId: string, inviteId: string): Promise<void> {
    await this.db.client
      .delete(workspaceInvites)
      .where(and(eq(workspaceInvites.workspaceId, workspaceId), eq(workspaceInvites.id, inviteId)));
  }

  async acceptInvites(emails: string[]): Promise<void> {
    if (emails.length === 0) return;
    await this.db.client.execute(sql`
      with accepted as (
        delete from workspace_invites i using users u
        where i.email = lower(u.email) and i.email = any(${sql.param(emails)}::text[])
        returning i.workspace_id, u.id as user_id, i.role
      )
      insert into workspace_members (workspace_id, user_id, role)
      select workspace_id, user_id, role from accepted
      on conflict (workspace_id, user_id) do update set role = excluded.role
      where workspace_members.role = 'guest'`);
  }

  async inviteToken(workspaceId: string): Promise<string | null> {
    const [row] = await this.db.client
      .select({ token: workspaces.inviteToken })
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId));
    return row?.token ?? null;
  }

  async setInviteToken(workspaceId: string, inviteToken: string | null): Promise<void> {
    await this.db.client
      .update(workspaces)
      .set({ inviteToken })
      .where(eq(workspaces.id, workspaceId));
  }

  async findByInviteToken(token: string): Promise<LinkedWorkspace | null> {
    const [row] = await this.db.client
      .select({ id: workspaces.id, name: workspaces.name, memberCount })
      .from(workspaces)
      .where(eq(workspaces.inviteToken, token));
    return row ?? null;
  }
}
