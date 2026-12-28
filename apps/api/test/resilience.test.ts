import { type ChildProcess, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { UserDto } from '@nova/shared';
import { eq, inArray } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ExpiredRowsCleaner } from '../src/modules/identity/infrastructure/expired-rows.cleaner.js';
import { Database } from '../src/shared/infrastructure/database/database.js';
import { authCodes, rateLimits, sessions } from '../src/shared/infrastructure/database/schema.js';
import { browser, newEmail, newIp, signUp, startApp, type TestApp } from './helpers.js';

const PASSWORD = 'correct-horse';
const admin = new pg.Client({ connectionString: process.env.DATABASE_URL });
let t: TestApp;
beforeAll(async () => {
  t = await startApp();
  await admin.connect();
});
afterAll(async () => {
  await admin.end();
  await t.app.close();
});

/** Ish davomida foydalanuvchi qatorini boshqa tranzaksiya ushlab turadi. */
async function whileLocked<T>(email: string, work: () => Promise<T>): Promise<T> {
  await admin.query('begin');
  try {
    await admin.query('select 1 from users where email = $1 for update', [email]);
    return await work();
  } finally {
    await admin.query('rollback');
  }
}

describe('Postgres ulanishi uzilganda', () => {
  const PORT = '4111';
  const APP_NAME = 'resilience-test';
  let child: ChildProcess;
  let email: string;

  beforeAll(async () => {
    ({ email } = await signUp(t, PASSWORD));
    const url = new URL(process.env.DATABASE_URL!);
    url.searchParams.set('application_name', APP_NAME);
    child = spawn(process.execPath, ['--import', 'tsx', 'src/main.ts'], {
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      env: { ...process.env, DATABASE_URL: url.href, PORT },
      stdio: 'ignore',
    });
    await vi.waitFor(async () => expect(await login()).toBe(200), {
      timeout: 20_000,
      interval: 300,
    });
  }, 30_000);
  afterAll(() => void child?.kill('SIGKILL'));

  const login = async () => {
    const res = await fetch(`http://127.0.0.1:${PORT}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': newIp() },
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    return res.status;
  };
  const terminate = () =>
    admin.query(
      `select pg_terminate_backend(pid) from pg_stat_activity
       where datname = current_database() and application_name = $1`,
      [APP_NAME],
    );

  it("bo'sh turgan ulanish: jarayon yiqilmaydi va ishlashda davom etadi", async () => {
    expect((await terminate()).rowCount).toBeGreaterThan(0);
    await new Promise((r) => setTimeout(r, 1000));
    expect(child.exitCode).toBeNull();
    expect(await login()).toBe(200);
  });

  it("tranzaksiya o'rtasida: so'rov 503 oladi, jarayon yiqilmaydi", async () => {
    const status = await whileLocked(email, async () => {
      const pending = login();
      const waiting = () =>
        admin
          .query(
            `select 1 from pg_stat_activity
             where application_name = $1 and wait_event_type = 'Lock'`,
            [APP_NAME],
          )
          .then((r) => r.rowCount);
      await expect.poll(waiting, { timeout: 5_000, interval: 50 }).toBe(1);
      await terminate();
      return pending;
    });
    expect(status).toBe(503);
    expect(child.exitCode).toBeNull();
    expect(await login()).toBe(200);
  });
});

describe('baza xatolari', () => {
  it("band qatorni cheksiz kutmaydi: 503 va qayta urinish so'rovi", async () => {
    const { agent, email } = await signUp(t);
    const res = await whileLocked(email, async () =>
      agent.patch('/api/v1/auth/me').send({ name: 'B' }),
    );
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('UNAVAILABLE');
    await agent.patch('/api/v1/auth/me').send({ name: 'B' }).expect(200);
  });

  it('logga parol xeshini yozmaydi', async () => {
    const agent = browser(t);
    const email = newEmail();
    await agent.post('/api/v1/auth/start').send({ email }).expect(200);
    const code = t.mailer.codes.get(email);
    await agent.post('/api/v1/auth/code/verify').send({ email, code }).expect(200);
    const written: string[] = [];
    const capture = (chunk: unknown) => {
      written.push(String(chunk));
      return true;
    };
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(capture);
    const out = vi.spyOn(process.stdout, 'write').mockImplementation(capture);
    await agent.post('/api/v1/auth/onboarding').send({
      name: 'a\u0000b',
      password: PASSWORD,
      useCase: 'work',
      workspaceName: 'W',
    });
    err.mockRestore();
    out.mockRestore();
    expect(written.join('')).not.toMatch(/[A-Za-z0-9+/]{22}==:[A-Za-z0-9+/]{86}==/);
  });
});

it("muddati o'tgan qatorlar o'chiriladi, amaldagilari qoladi", async () => {
  const db = t.app.get(Database).client;
  const user = await signUp(t, PASSWORD);
  const web = browser(t);
  await web.post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD }).expect(200);
  const { id } = await user.call<UserDto>('get', '/auth/me');
  const [first] = await db.select().from(sessions).where(eq(sessions.userId, id));
  const past = new Date(Date.now() - 1000);
  const future = new Date(Date.now() + 60_000);
  await db.update(sessions).set({ expiresAt: past }).where(eq(sessions.id, first!.id));
  const [dead, alive] = [newEmail(), newEmail()];
  const code = { email: user.email, codeHash: 'x' };
  await db.insert(authCodes).values([
    { flowHash: dead, expiresAt: past, ...code },
    { flowHash: alive, expiresAt: future, ...code },
  ]);
  await db.insert(rateLimits).values([
    { key: dead, count: 1, resetsAt: past },
    { key: alive, count: 1, resetsAt: future },
  ]);

  await t.app.get(ExpiredRowsCleaner).clean();

  const keys = [dead, alive];
  const left = {
    sessions: await db.select().from(sessions).where(eq(sessions.userId, id)),
    codes: await db.select().from(authCodes).where(inArray(authCodes.flowHash, keys)),
    limits: await db.select().from(rateLimits).where(inArray(rateLimits.key, keys)),
  };
  expect(left.sessions).toHaveLength(1);
  expect(left.codes.map((c) => c.flowHash)).toEqual([alive]);
  expect(left.limits.map((l) => l.key)).toEqual([alive]);
});
