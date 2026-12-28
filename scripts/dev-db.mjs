// Docker'siz lokal Postgres: klaster .local/postgres da, faqat 127.0.0.1:5433 da tinglaydi.
// Kompyuterdagi boshqa Postgres serverlariga tegmaydi.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = join(root, '.local', 'postgres');
const log = join(root, '.local', 'postgres.log');
const PORT = '5433';
const DATABASES = ['nova', 'nova_test'];

function versionDirs(base, sub) {
  if (!existsSync(base)) return [];
  return readdirSync(base)
    .filter((v) => /^\d+$/.test(v))
    .sort((a, b) => Number(b) - Number(a))
    .map((v) => join(base, v, sub));
}

function findBin() {
  const candidates = [
    process.env.PG_BIN,
    ...(process.env.PATH ?? '').split(':'),
    ...versionDirs('/Library/PostgreSQL', 'bin'),
    ...versionDirs('/usr/lib/postgresql', 'bin'),
    '/opt/homebrew/opt/postgresql@16/bin',
    '/usr/local/opt/postgresql@16/bin',
  ].filter(Boolean);
  const bin = candidates.find(
    (d) => existsSync(join(d, 'initdb')) && existsSync(join(d, 'pg_ctl')),
  );
  if (!bin) {
    console.error("PostgreSQL topilmadi. O'rnating yoki PG_BIN ni ko'rsating.");
    process.exit(1);
  }
  return bin;
}

const bin = findBin();
const run = (cmd, args, stdio = 'inherit') => execFileSync(join(bin, cmd), args, { stdio });
const isRunning = () => {
  try {
    run('pg_ctl', ['-D', data, 'status'], 'ignore');
    return true;
  } catch {
    return false; // pg_ctl status ishlamayotgan server uchun nolga teng bo'lmagan kod qaytaradi
  }
};

const command = process.argv[2];
if (command === 'start') {
  if (!existsSync(join(data, 'PG_VERSION'))) {
    mkdirSync(data, { recursive: true });
    run(
      'initdb',
      ['-D', data, '-U', 'nova', '-A', 'trust', '-E', 'UTF8', '--locale=en_US.UTF-8'],
      'ignore',
    );
  }
  if (!isRunning()) {
    const opts = `-p ${PORT} -c listen_addresses=127.0.0.1 -c unix_socket_directories=''`;
    run('pg_ctl', ['-D', data, '-l', log, '-o', opts, '-w', 'start'], 'ignore');
  }
  const conn = ['-h', '127.0.0.1', '-p', PORT, '-U', 'nova'];
  const list = execFileSync(join(bin, 'psql'), [
    ...conn,
    '-d',
    'postgres',
    '-Atc',
    'select datname from pg_database',
  ]);
  const existing = list.toString().split('\n');
  for (const db of DATABASES) if (!existing.includes(db)) run('createdb', [...conn, db]);
  console.log(`Postgres tayyor: postgres://nova@127.0.0.1:${PORT}/nova`);
} else if (command === 'stop') {
  if (isRunning()) run('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
  else console.log('Postgres ishlamayapti.');
} else {
  console.error('Foydalanish: node scripts/dev-db.mjs start|stop');
  process.exit(1);
}
