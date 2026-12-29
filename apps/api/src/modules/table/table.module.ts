import { Module } from '@nestjs/common';
import { FileModule } from '../file/file.module.js';
import { NotificationModule } from '../notification/notification.module.js';
import { PageModule } from '../page/page.module.js';
import { WorkspaceModule } from '../workspace/workspace.module.js';
import { CellEffectsService } from './application/cell-effects.service.js';
import { ReminderService } from './application/reminder.service.js';
import { TableService } from './application/table.service.js';
import { ReminderRepository } from './domain/reminder.repository.js';
import { TableRepository } from './domain/table.repository.js';
import { DrizzleReminderRepository } from './infrastructure/drizzle-reminder.repository.js';
import { DrizzleTableRepository } from './infrastructure/drizzle-table.repository.js';
import { ReminderScheduler } from './infrastructure/reminder.scheduler.js';
import { TableController } from './presentation/table.controller.js';

/** Database'lar. Kodda "table": "database" nomi infratuzilmadagi bazaga band. */
@Module({
  imports: [PageModule, WorkspaceModule, FileModule, NotificationModule],
  controllers: [TableController],
  exports: [TableService],
  providers: [
    TableService,
    CellEffectsService,
    ReminderService,
    ReminderScheduler,
    { provide: TableRepository, useClass: DrizzleTableRepository },
    { provide: ReminderRepository, useClass: DrizzleReminderRepository },
  ],
})
export class TableModule {}
