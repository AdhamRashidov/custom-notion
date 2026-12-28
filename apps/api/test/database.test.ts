import { type ChildProcess, spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import type { PageDto } from '@nova/shared';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signUp, startApp, type TestApp } from './helpers.js';

const url = process.env.DATABASE_URL!;
const API = fileURLToPath(new URL('../', import.meta.url));
const db = new pg.Pool({ connectionString: url, max: 4 });
let app: TestApp;
let child: ChildProcess | undefined;
beforeAll(async () => {
  app = await startApp();
});
afterAll(async () => {
  child?.kill('SIGKILL');
  await app.app.close();
  await db.end();
});

/** Workspace daraxti qulfini ushlab turadi: sekin tranzaksiya o'rnida. */
async function holdLock(workspaceId: string): Promise<() => Promise<void>> {
  const client = await db.connect();
  await client.query('begin');
  await client.query('select 1 from workspaces where id = $1 for no key update', [workspaceId]);
  return async () => {
    await client.query('rollback');
    client.release();
  };
}

describe('baza', () => {
  it.each([
    ['sarlavha tahriri', 'patch', '', { title: 'x' }],
    ["ko'chirish", 'post', '/move', { parentId: null, afterId: null }],
  ] as const)(
    "bitta workspace'dagi navbat (%s) boshqalarni to'xtatib qo'ymaydi",
    async (_, method, action, body) => {
      const [a, b] = [await signUp(app), await signUp(app)];
      const page = await a.createPage('A');
      const release = await holdLock(a.workspace.id);
      const writes = Array.from({ length: 12 }, () =>
        a.call(method, `/pages/${page.id}${action}`, body).catch(() => null),
      );
      await sleep(1500);
      const other = b
        .call<PageDto[]>('get', `/workspaces/${b.workspace.id}/pages`)
        .then(() => 'ok');
      const result = await Promise.race([other, sleep(4000, 'blocked')]);
      await release();
      await Promise.all([...writes, other]);
      expect(result).toBe('ok');
    },
  );

  it('sarlavha tahriri va sevimlilar daraxt qulfini kutmaydi', async () => {
    const u = await signUp(app);
    const page = await u.createPage('A');
    const release = await holdLock(u.workspace.id);
    const writes = Promise.all([
      u.call('patch', `/pages/${page.id}`, { title: 'B' }, 200),
      u.call('put', `/pages/${page.id}/favorite`, {}, 200),
    ]).then(() => 'ok');
    const result = await Promise.race([writes, sleep(3000, 'blocked')]);
    await release();
    await writes;
    expect(result).toBe('ok');
  });

  it('tranzaksiya ichidagi ulanish uzilsa API jarayoni yiqilmaydi', async () => {
    const u = await signUp(app);
    const page = await u.createPage('A');
    const childUrl = new URL(url);
    childUrl.searchParams.set('application_name', 'nova-child');
    child = spawn(process.execPath, ['--import', 'tsx', 'src/main.ts'], {
      cwd: API,
      env: { ...process.env, DATABASE_URL: childUrl.href, PORT: '4112' },
      stdio: 'ignore',
    });
    let exitCode: number | null = null;
    child.on('exit', (code) => (exitCode = code));
    const base = 'http://127.0.0.1:4112/api/v1';
    const up = () =>
      fetch(`${base}/workspaces`).then(
        (r) => r.status,
        () => 0,
      );
    await expect.poll(up, { timeout: 30_000, interval: 300 }).toBe(401);

    const cookies = u.agent.jar.getCookies({
      domain: '127.0.0.1',
      path: '/',
      secure: false,
      script: false,
    });
    const cookie = cookies.toValueString();
    const release = await holdLock(u.workspace.id);
    const move = fetch(`${base}/pages/${page.id}/move`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: '{"parentId":null,"afterId":null}',
    }).then(
      (r) => r.status,
      (e: Error) => e.message,
    );
    await sleep(1000);
    const killed = await db.query(
      `select pg_terminate_backend(pid) from pg_stat_activity
       where datname = current_database() and application_name = 'nova-child' and wait_event_type = 'Lock'`,
    );
    await move;
    await release();
    await sleep(500);
    expect(killed.rowCount).toBe(1);
    expect(exitCode).toBeNull();
  }, 60_000);

  it("0000 dagi mavjud foydalanuvchi migratsiyadan keyin onboarding'ga qaytarilmaydi", async () => {
    const dir = fileURLToPath(new URL('../drizzle/', import.meta.url));
    const [first, ...rest] = readdirSync(dir)
      .filter((f) => f.endsWith('.sql'))
      .sort()
      .map((f) => readFileSync(dir + f, 'utf8').replaceAll('"public".', 'mig_check.'));
    const client = await db.connect();
    try {
      await client.query('begin');
      await client.query('create schema mig_check');
      await client.query('set local search_path to mig_check');
      await client.query(first!);
      await client.query(`
        insert into users (id, name, email, password_hash) values (gen_random_uuid(), 'Old', 'o@x.y', 'h');
        insert into workspaces (id, name) values (gen_random_uuid(), 'Old space');
        insert into workspace_members select w.id, u.id, 'owner' from workspaces w, users u`);
      for (const migration of rest) await client.query(migration);
      const { rows } = await client.query('select onboarded_at from users');
      expect(rows[0].onboarded_at).not.toBeNull();
    } finally {
      await client.query('rollback');
      client.release();
    }
  });
});
