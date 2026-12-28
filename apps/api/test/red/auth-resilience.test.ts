import { type ChildProcess, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterEach, expect, it } from 'vitest';

const API = fileURLToPath(new URL('../../', import.meta.url));
const PORT = '4101';
const APP_NAME = 'red-crash';
let child: ChildProcess | undefined;
afterEach(() => void child?.kill('SIGKILL'));

it("RED: Postgres bo'sh ulanishni uzsa (restart, failover) API jarayoni yiqilmaydi", async () => {
  const url = new URL(process.env.DATABASE_URL!);
  url.searchParams.set('application_name', APP_NAME);
  child = spawn(process.execPath, ['--import', 'tsx', 'src/main.ts'], {
    cwd: API,
    env: { ...process.env, DATABASE_URL: url.href, PORT },
    stdio: 'ignore',
  });
  let exitCode: number | null = null;
  child.on('exit', (code) => (exitCode = code));
  const login = () =>
    fetch(`http://127.0.0.1:${PORT}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@example.com', password: 'x' }),
    }).then((r) => r.status);
  await expect.poll(() => login().catch(() => 0), { timeout: 15_000, interval: 300 }).toBe(400);

  const admin = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await admin.connect();
  const killed = await admin.query(
    `select pg_terminate_backend(pid) from pg_stat_activity
     where datname = current_database() and application_name = $1`,
    [APP_NAME],
  );
  await admin.end();
  expect(killed.rowCount).toBeGreaterThan(0);
  await new Promise((r) => setTimeout(r, 1000));
  expect(exitCode).toBeNull();
  expect(await login()).toBe(400);
});
