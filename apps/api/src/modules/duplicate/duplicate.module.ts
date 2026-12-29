import { Module } from '@nestjs/common';
import { FileModule } from '../file/file.module.js';
import { PageModule } from '../page/page.module.js';
import { TableModule } from '../table/table.module.js';
import { DuplicateService } from './application/duplicate.service.js';
import { DuplicateController } from './presentation/duplicate.controller.js';

/** Nusxa sahifa, jadval va fayl context'larining hammasiga tegadi, shuning uchun alohida modul. */
@Module({
  imports: [PageModule, TableModule, FileModule],
  controllers: [DuplicateController],
  providers: [DuplicateService],
})
export class DuplicateModule {}
