import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { newEmail, signUp, startApp, type TestApp } from '../helpers.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(() => t.app.close());

const http = () => request(t.app.getHttpServer());

/** Yangi, onboarding'dan o'tmagan foydalanuvchi. */
async function fresh() {
  const agent = request.agent(t.app.getHttpServer());
  const email = newEmail();
  await agent.post('/api/v1/auth/start').send({ email }).expect(200);
  const code = t.mailer.codes.get(email);
  await agent.post('/api/v1/auth/code/verify').send({ email, code }).expect(200);
  return agent;
}

describe('RED: xatolarni moslash', () => {
  it('juda katta body 500 emas, 413', async () => {
    const res = await http()
      .post('/api/v1/auth/start')
      .send({ email: 'a'.repeat(200_000) });
    expect(res.status).toBe(413);
  });

  it("noma'lum charset 500 emas, 415", async () => {
    const res = await http()
      .post('/api/v1/auth/start')
      .set('Content-Type', 'application/json; charset=foo')
      .send('{"email":"a@b.co"}');
    expect(res.status).toBe(415);
  });

  it('buzuq gzip body 500 emas, 400', async () => {
    const req = http()
      .post('/api/v1/auth/start')
      .set('Content-Type', 'application/json')
      .set('Content-Encoding', 'gzip');
    req.write(randomBytes(32));
    const res = await req;
    expect(res.status).toBe(400);
  });

  it('ismdagi null bayt 500 emas, 422', async () => {
    const { agent } = await signUp(t);
    const res = await agent.patch('/api/v1/auth/me').send({ name: 'a\u0000b' });
    expect(res.status).toBe(422);
  });

  it("baza xatosi logga parol xeshini yozmaydi", async () => {
    const agent = await fresh();
    const written: string[] = [];
    const capture = (chunk: unknown) => {
      written.push(String(chunk));
      return true;
    };
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(capture);
    const out = vi.spyOn(process.stdout, 'write').mockImplementation(capture);
    await agent.post('/api/v1/auth/onboarding').send({
      name: 'a\u0000b',
      password: 'correct-horse',
      useCase: 'work',
      workspaceName: 'W',
    });
    err.mockRestore();
    out.mockRestore();
    expect(written.join('')).not.toMatch(/[A-Za-z0-9+/]{22}==:[A-Za-z0-9+/]{86}==/);
  });

  it("Google'ga ulanib bo'lmasa brauzer JSON emas, login sahifasini ko'radi", async () => {
    const start = vi.spyOn(t.google, 'start').mockRejectedValueOnce(new Error('discovery failed'));
    const res = await http().get('/api/v1/auth/google');
    start.mockRestore();
    expect(res.status).toBe(302);
    expect(res.headers.location).toContain('/login?error=google');
  });
});

describe('RED: sarlavhalar', () => {
  it("framework'ni oshkor qilmaydi, nosniff va no-store beradi", async () => {
    const { agent } = await signUp(t);
    const { headers } = await agent.get('/api/v1/auth/me').expect(200);
    expect.soft(headers['x-powered-by']).toBeUndefined();
    expect.soft(headers['x-content-type-options']).toBe('nosniff');
    expect.soft(headers['cache-control']).toContain('no-store');
  });
});
