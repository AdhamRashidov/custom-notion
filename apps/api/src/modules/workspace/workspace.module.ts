import { Module } from '@nestjs/common';
import { WorkspaceService } from './application/workspace.service.js';
import { WorkspaceRepository } from './domain/workspace.repository.js';
import { DrizzleWorkspaceRepository } from './infrastructure/drizzle-workspace.repository.js';
import { WorkspaceController } from './presentation/workspace.controller.js';

@Module({
  controllers: [WorkspaceController],
  providers: [
    WorkspaceService,
    { provide: WorkspaceRepository, useClass: DrizzleWorkspaceRepository },
  ],
  exports: [WorkspaceService],
})
export class WorkspaceModule {}
