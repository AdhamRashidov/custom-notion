import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const ENV_FILE = fileURLToPath(new URL('../.env', import.meta.url));
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

function devDatabaseUrl(): string | undefined {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  return existsSync(ENV_FILE) ? parseEnv(readFileSync(ENV_FILE, 'utf8')).DATABASE_URL : undefined;
}

/**
 * Testlar bazani tozalaydi, shuning uchun dev bazasida emas, yonidagi `<nom>_test` da ishlaydi.
 * Boshqa manzil kerak bo'lsa (masalan CI): TEST_DATABASE_URL.
 */
export function testDatabaseUrl(): string {
  const explicit = process.env.TEST_DATABASE_URL;
  const dev = devDatabaseUrl();
  if (!explicit && !dev) return 'postgres://nova@127.0.0.1:5433/nova_test'; // npm run db:start

  const url = new URL(explicit || dev!);
  if (!explicit) {
    if (!LOCAL_HOSTS.includes(url.hostname)) {
      throw new Error(
        `DATABASE_URL lokal emas (${url.hostname}). Testlar uchun TEST_DATABASE_URL ni bering`,
      );
    }
    url.pathname += '_test';
  }
  if (!url.pathname.endsWith('_test')) {
    throw new Error('Test bazasi nomi _test bilan tugashi shart: testlar uni tozalaydi');
  }
  return url.href;
}
