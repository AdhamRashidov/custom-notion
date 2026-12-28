import { Module } from '@nestjs/common';
import { IdentityModule } from './modules/identity/identity.module.js';
import { PageModule } from './modules/page/page.module.js';
import { TableModule } from './modules/table/table.module.js';
import { WorkspaceModule } from './modules/workspace/workspace.module.js';
import { DatabaseModule } from './shared/infrastructure/database/database.module.js';

@Module({ imports: [DatabaseModule, IdentityModule, WorkspaceModule, PageModule, TableModule] })
export class AppModule {}
