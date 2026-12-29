import { Inject, Injectable } from '@nestjs/common';
import type { MemberRole, WorkspaceDto } from '@nova/shared';
import { Changes } from '../../../shared/application/changes.js';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { ForbiddenError, NotFoundError } from '../../../shared/domain/domain-error.js';
import { canManageWorkspace, createWorkspace, type Participant } from '../domain/workspace.js';
import { WorkspaceRepository } from '../domain/workspace.repository.js';

@Injectable()
export class WorkspaceService {
  constructor(
    @Inject(WorkspaceRepository) private readonly workspaces: WorkspaceRepository,
    @Inject(Changes) private readonly changes: Changes,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  async create(name: string, ownerId: string): Promise<WorkspaceDto> {
    const workspace = createWorkspace(name);
    await this.uow.run(() => this.workspaces.create(workspace, ownerId));
    return { ...workspace, role: 'owner', memberCount: 1 };
  }

  async list(userId: string): Promise<WorkspaceDto[]> {
    const memberships = await this.workspaces.listForUser(userId);
    return memberships.map(({ workspace, ...membership }) => ({ ...workspace, ...membership }));
  }

  async get(workspaceId: string, userId: string): Promise<WorkspaceDto> {
    const workspace = (await this.list(userId)).find((w) => w.id === workspaceId);
    if (!workspace) throw new NotFoundError('Workspace not found');
    return workspace;
  }

  async rename(workspaceId: string, name: string, userId: string): Promise<WorkspaceDto> {
    const role = await this.requireMember(workspaceId, userId);
    if (!canManageWorkspace(role)) throw new ForbiddenError('Only owners can rename a workspace');
    await this.workspaces.rename(workspaceId, name);
    this.changes.publish({ workspaceId, change: { kind: 'members' } });
    return this.get(workspaceId, userId);
  }

  /** Begona workspace mavjudligini oshkor qilmaslik uchun 403 emas, 404 qaytariladi. */
  async requireMember(workspaceId: string, userId: string): Promise<MemberRole> {
    const { role } = await this.requireParticipant(workspaceId, userId);
    if (role === 'guest') throw new ForbiddenError('Only workspace members can do this');
    return role;
  }

  async requireParticipant(workspaceId: string, userId: string): Promise<Participant> {
    const participant = await this.findParticipant(workspaceId, userId);
    if (!participant) throw new NotFoundError('Workspace not found');
    return participant;
  }

  findParticipant(workspaceId: string, userId: string): Promise<Participant | null> {
    return this.workspaces.findParticipant(workspaceId, userId);
  }
}
