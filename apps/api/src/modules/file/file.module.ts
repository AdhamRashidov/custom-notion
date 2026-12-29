import { Module } from '@nestjs/common';
import { PageModule } from '../page/page.module.js';
import { FileService } from './application/file.service.js';
import { FileRepository } from './domain/file.repository.js';
import { DrizzleFileRepository } from './infrastructure/drizzle-file.repository.js';
import { UnfinishedUploadsCleaner } from './infrastructure/unfinished-uploads.cleaner.js';
import { FileController } from './presentation/file.controller.js';

/** Sahifalarga yuklangan rasm, video va boshqa fayllar. */
@Module({
  imports: [PageModule],
  controllers: [FileController],
  exports: [FileService],
  providers: [
    FileService,
    UnfinishedUploadsCleaner,
    { provide: FileRepository, useClass: DrizzleFileRepository },
  ],
})
export class FileModule {}
