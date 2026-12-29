import { Module } from '@nestjs/common';
import { IdentityModule } from './modules/identity/identity.module.js';
import { LiveModule } from './modules/live/live.module.js';
import { PageModule } from './modules/page/page.module.js';
import { TableModule } from './modules/table/table.module.js';
import { WorkspaceModule } from './modules/workspace/workspace.module.js';
import { ServicesModule } from './shared/infrastructure/services.module.js';
import { DatabaseModule } from './shared/infrastructure/database/database.module.js';

@Module({
  imports: [
    DatabaseModule,
    ServicesModule,
    IdentityModule,
    WorkspaceModule,
    PageModule,
    TableModule,
    LiveModule,
  ],
})
export class AppModule {}
