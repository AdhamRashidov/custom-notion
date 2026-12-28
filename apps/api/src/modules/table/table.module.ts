import { Module } from '@nestjs/common';
import { PageModule } from '../page/page.module.js';
import { TableService } from './application/table.service.js';
import { TableRepository } from './domain/table.repository.js';
import { DrizzleTableRepository } from './infrastructure/drizzle-table.repository.js';
import { TableController } from './presentation/table.controller.js';

/** Database'lar. Kodda "table": "database" nomi infratuzilmadagi bazaga band. */
@Module({
  imports: [PageModule],
  controllers: [TableController],
  providers: [TableService, { provide: TableRepository, useClass: DrizzleTableRepository }],
})
export class TableModule {}
