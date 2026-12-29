import { Module } from '@nestjs/common';
import { WorkspaceModule } from '../workspace/workspace.module.js';
import { AccessKeeperService } from './application/access-keeper.service.js';
import { PageAccessService } from './application/page-access.service.js';
import { PageCopyService } from './application/page-copy.service.js';
import { PagePlacementService } from './application/page-placement.service.js';
import { PageContentService } from './application/page-content.service.js';
import { PagePeopleService } from './application/page-people.service.js';
import { PageService } from './application/page.service.js';
import { ShareService } from './application/share.service.js';
import { GrantRepository } from './domain/grant.repository.js';
import { PageContentRepository } from './domain/page-content.repository.js';
import { PageRepository } from './domain/page.repository.js';
import { DrizzlePageContentRepository } from './infrastructure/drizzle-page-content.repository.js';
import { DrizzlePageRepository } from './infrastructure/drizzle-page.repository.js';
import { DrizzleGrantRepository } from './infrastructure/drizzle-grant.repository.js';
import { ShareController } from './presentation/share.controller.js';
import { PageController } from './presentation/page.controller.js';

@Module({
  imports: [WorkspaceModule],
  controllers: [PageController, ShareController],
  exports: [PageService, PageAccessService, PageContentService, PageCopyService, PagePeopleService],
  providers: [
    AccessKeeperService,
    PageService,
    PageAccessService,
    PageContentService,
    PagePeopleService,
    PageCopyService,
    PagePlacementService,
    ShareService,
    { provide: GrantRepository, useClass: DrizzleGrantRepository },
    { provide: PageRepository, useClass: DrizzlePageRepository },
    { provide: PageContentRepository, useClass: DrizzlePageContentRepository },
  ],
})
export class PageModule {}
