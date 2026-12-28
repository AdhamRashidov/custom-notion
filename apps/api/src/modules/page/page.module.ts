import { Module } from '@nestjs/common';
import { WorkspaceModule } from '../workspace/workspace.module.js';
import { PageContentService } from './application/page-content.service.js';
import { PageService } from './application/page.service.js';
import { PageContentRepository } from './domain/page-content.repository.js';
import { PageRepository } from './domain/page.repository.js';
import { DrizzlePageContentRepository } from './infrastructure/drizzle-page-content.repository.js';
import { DrizzlePageRepository } from './infrastructure/drizzle-page.repository.js';
import { PageController } from './presentation/page.controller.js';

@Module({
  imports: [WorkspaceModule],
  controllers: [PageController],
  exports: [PageService],
  providers: [
    PageService,
    PageContentService,
    { provide: PageRepository, useClass: DrizzlePageRepository },
    { provide: PageContentRepository, useClass: DrizzlePageContentRepository },
  ],
})
export class PageModule {}
