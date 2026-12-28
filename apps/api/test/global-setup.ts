import pg from 'pg';
import { runMigrations } from '../src/shared/infrastructure/database/run-migrations.js';
import { testDatabaseUrl } from './database-url.js';

async function createIfMissing(url: string): Promise<void> {
  const admin = new URL(url);
  const name = decodeURIComponent(admin.pathname.slice(1));
  admin.pathname = '/postgres';
  const client = new pg.Client({ connectionString: admin.href });
  await client.connect();
  try {
    const found = await client.query('select 1 from pg_database where datname = $1', [name]);
    if (found.rowCount === 0)
      await client.query(`create database ${client.escapeIdentifier(name)}`);
  } finally {
    await client.end();
  }
}

export default async function setup(): Promise<void> {
  const url = testDatabaseUrl();
  await createIfMissing(url);
  await runMigrations(url);
  const pool = new pg.Pool({ connectionString: url });
  await pool.query('truncate users, workspaces, auth_codes, rate_limits cascade');
  await pool.end();
}
