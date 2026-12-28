import { fileURLToPath } from 'node:url';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import pg from 'pg';
import { env } from '../src/config/env.js';

/**
 * `npm run dev` oldidan: baza koddan orqada bo'lsa sababini aytib to'xtaydi. Bazaga yozmaydi.
 * `src` dan tashqarida: production build'ga kirmaydi.
 */
const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url));

async function lastAppliedAt(): Promise<number> {
  const client = new pg.Client({
    connectionString: env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });
  try {
    await client.connect();
    const journal = await client.query(
      `select to_regclass('drizzle.__drizzle_migrations') as name`,
    );
    if (!journal.rows[0].name) return 0;
    const last = await client.query(
      'select max(created_at) as at from drizzle.__drizzle_migrations',
    );
    return Number(last.rows[0].at);
  } finally {
    await client.end();
  }
}

try {
  const appliedAt = await lastAppliedAt();
  const pending = readMigrationFiles({ migrationsFolder }).filter(
    (migration) => migration.folderMillis > appliedAt,
  );
  if (pending.length > 0) {
    console.error(
      `\nBazada ${pending.length} ta migratsiya qo'llanmagan. Avval bajaring: npm run db:migrate\n`,
    );
    process.exitCode = 1;
  }
} catch (error) {
  // Ulanish xatosida manzil (parol bilan) chiqib ketmasin
  const code = error instanceof Error && 'code' in error ? String(error.code) : 'ulanish xatosi';
  console.error(`\nBazani tekshirib bo'lmadi (${code}). DATABASE_URL va Postgres'ni tekshiring.\n`);
  process.exitCode = 1;
}
