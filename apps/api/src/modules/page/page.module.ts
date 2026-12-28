import { Module } from '@nestjs/common';
import { WorkspaceModule } from '../workspace/workspace.module.js';
import { PageService } from './application/page.service.js';
import { PageRepository } from './domain/page.repository.js';
import { DrizzlePageRepository } from './infrastructure/drizzle-page.repository.js';
import { PageController } from './presentation/page.controller.js';

@Module({
  imports: [WorkspaceModule],
  controllers: [PageController],
  providers: [PageService, { provide: PageRepository, useClass: DrizzlePageRepository }],
})
export class PageModule {}
