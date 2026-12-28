import { env } from '../../../config/env.js';
import { runMigrations } from './run-migrations.js';

await runMigrations(env.DATABASE_URL);
console.log('Migratsiyalar bajarildi.');
