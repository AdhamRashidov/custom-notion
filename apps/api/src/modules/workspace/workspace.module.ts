import { Module } from '@nestjs/common';
import { MemberService } from './application/member.service.js';
import { MemberRepository } from './domain/member.repository.js';
import { DrizzleMemberRepository } from './infrastructure/drizzle-member.repository.js';
import { MemberController } from './presentation/member.controller.js';
import { WorkspaceService } from './application/workspace.service.js';
import { WorkspaceRepository } from './domain/workspace.repository.js';
import { DrizzleWorkspaceRepository } from './infrastructure/drizzle-workspace.repository.js';
import { WorkspaceController } from './presentation/workspace.controller.js';

@Module({
  controllers: [WorkspaceController, MemberController],
  providers: [
    WorkspaceService,
    MemberService,
    { provide: MemberRepository, useClass: DrizzleMemberRepository },
    { provide: WorkspaceRepository, useClass: DrizzleWorkspaceRepository },
  ],
  exports: [WorkspaceService, MemberService],
})
export class WorkspaceModule {}
