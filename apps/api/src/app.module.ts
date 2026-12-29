import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DuplicateModule } from './modules/duplicate/duplicate.module.js';
import { FileModule } from './modules/file/file.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { LiveModule } from './modules/live/live.module.js';
import { NotificationModule } from './modules/notification/notification.module.js';
import { PageModule } from './modules/page/page.module.js';
import { TableModule } from './modules/table/table.module.js';
import { WorkspaceModule } from './modules/workspace/workspace.module.js';
import { ServicesModule } from './shared/infrastructure/services.module.js';
import { DatabaseModule } from './shared/infrastructure/database/database.module.js';
import { ForeignOriginGuard } from './shared/presentation/own-origin.js';

@Module({
  imports: [
    DatabaseModule,
    ServicesModule,
    IdentityModule,
    WorkspaceModule,
    PageModule,
    NotificationModule,
    FileModule,
    TableModule,
    DuplicateModule,
    LiveModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ForeignOriginGuard }],
})
export class AppModule {}
