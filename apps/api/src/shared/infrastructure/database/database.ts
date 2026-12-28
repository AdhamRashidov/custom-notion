import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { env } from '../../../config/env.js';
import { UnitOfWork } from '../../application/unit-of-work.js';
import * as schema from './schema.js';

type Db = Pick<
  NodePgDatabase<typeof schema>,
  'select' | 'insert' | 'update' | 'delete' | 'execute'
>;

@Injectable()
export class Database extends UnitOfWork implements OnApplicationShutdown {
  private readonly pool = new pg.Pool({ connectionString: env.DATABASE_URL });
  private readonly root = drizzle(this.pool, { schema });
  private readonly tx = new AsyncLocalStorage<Db>();

  /** Ochiq tranzaksiya bo'lsa o'sha, aks holda oddiy ulanish. */
  get client(): Db {
    return this.tx.getStore() ?? this.root;
  }

  run<T>(work: () => Promise<T>): Promise<T> {
    if (this.tx.getStore()) return work();
    return this.root.transaction((tx) => this.tx.run(tx, work));
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
