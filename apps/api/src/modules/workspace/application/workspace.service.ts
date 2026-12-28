import { Inject, Injectable } from '@nestjs/common';
import type { WorkspaceDto, WorkspaceRole } from '@nova/shared';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { ForbiddenError, NotFoundError } from '../../../shared/domain/domain-error.js';
import { canManageWorkspace, createWorkspace } from '../domain/workspace.js';
import { WorkspaceRepository } from '../domain/workspace.repository.js';

@Injectable()
export class WorkspaceService {
  constructor(
    @Inject(WorkspaceRepository) private readonly workspaces: WorkspaceRepository,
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
    return this.get(workspaceId, userId);
  }

  /** Begona workspace mavjudligini oshkor qilmaslik uchun 403 emas, 404 qaytariladi. */
  async requireMember(workspaceId: string, userId: string): Promise<WorkspaceRole> {
    const role = await this.workspaces.findRole(workspaceId, userId);
    if (!role) throw new NotFoundError('Workspace not found');
    return role;
  }
}
