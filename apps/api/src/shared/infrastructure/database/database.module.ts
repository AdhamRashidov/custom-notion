import { Global, Module } from '@nestjs/common';
import { UnitOfWork } from '../../application/unit-of-work.js';
import { Database } from './database.js';

@Global()
@Module({
  providers: [Database, { provide: UnitOfWork, useExisting: Database }],
  exports: [Database, UnitOfWork],
})
export class DatabaseModule {}
