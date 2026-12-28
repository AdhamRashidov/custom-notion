import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newEmail, signUp, startApp, type TestApp } from '../helpers.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(() => t.app.close());

const http = () => request(t.app.getHttpServer());
const post = (path: string, body: object) => http().post(`/api/v1/auth/${path}`).send(body);
const PASSWORD = 'correct-horse';
const wrongOf = (code: string) => (code === '000000' ? '111111' : '000000');

describe('RED: limitlar va bloklash', () => {
  it("begona odamning 5 ta xato urinishi jabrlanuvchining o'z kodini o'ldirmaydi", async () => {
    const { email } = await signUp(t);
    const victim = request.agent(t.app.getHttpServer());
    await victim.post('/api/v1/auth/start').send({ email }).expect(200);
    const code = t.mailer.codes.get(email)!;
    for (let i = 0; i < 5; i++) await post('code/verify', { email, code: wrongOf(code) });
    const res = await victim.post('/api/v1/auth/code/verify').send({ email, code });
    expect(res.status).toBe(200);
  });

  it("begona odamning 10 ta xato paroli to'g'ri parol egasini bloklamaydi", async () => {
    const { email } = await signUp(t, PASSWORD);
    for (let i = 0; i < 10; i++) await post('login', { email, password: 'x' }).expect(400);
    const res = await post('login', { email, password: PASSWORD });
    expect(res.status).toBe(200);
  });

  it("kod urinishlari tugagach qayta so'ralsa yangi xat ketadi (jim 200 emas)", async () => {
    const email = newEmail();
    await post('start', { email }).expect(200);
    const code = t.mailer.codes.get(email)!;
    for (let i = 0; i < 5; i++) await post('code/verify', { email, code: wrongOf(code) });
    const { sent } = t.mailer;
    const res = await post('code', { email });
    expect(res.status !== 200 || t.mailer.sent === sent + 1).toBe(true);
  });

  it("bitta manzildan yuzlab turli emailga parol sinash (spraying) cheklanadi", async () => {
    const statuses: number[] = [];
    for (let batch = 0; batch < 8; batch++) {
      const res = await Promise.all(
        Array.from({ length: 5 }, () => post('login', { email: newEmail(), password: PASSWORD })),
      );
      statuses.push(...res.map((r) => r.status));
    }
    expect(statuses).toContain(429);
  });

  it('bitta manzildan yuzlab turli emailga xat yuborish cheklanadi', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 100; i++) {
      statuses.push((await post('start', { email: newEmail() })).status);
    }
    expect(statuses).toContain(429);
  });

  it('yetib bormagan xatlar soatlik kod limitini yemaydi', async () => {
    const email = newEmail();
    const original = t.mailer.sendCode;
    t.mailer.sendCode = () => Promise.reject(new Error('smtp down'));
    try {
      for (let i = 0; i < 6; i++) await post('start', { email });
    } finally {
      t.mailer.sendCode = original;
    }
    const res = await post('start', { email });
    expect(res.status).toBe(200);
  });
});

describe('RED: parol qoidalari', () => {
  it("onboarding mavjud parolni eski parolsiz almashtirmaydi", async () => {
    const email = newEmail();
    const owner = request.agent(t.app.getHttpServer());
    await owner.post('/api/v1/auth/start').send({ email }).expect(200);
    const code = t.mailer.codes.get(email);
    await owner.post('/api/v1/auth/code/verify').send({ email, code }).expect(200);
    await owner.put('/api/v1/auth/password').send({ newPassword: PASSWORD }).expect(200);

    const device = request.agent(t.app.getHttpServer()); // method = password, tiklash huquqi yo'q
    await device.post('/api/v1/auth/login').send({ email, password: PASSWORD }).expect(200);
    await device.put('/api/v1/auth/password').send({ newPassword: 'attacker-pw' }).expect(400);
    await device.post('/api/v1/auth/onboarding').send({
      name: 'X',
      password: 'attacker-pw',
      useCase: 'work',
      workspaceName: 'X',
    });
    const res = await post('login', { email, password: PASSWORD });
    expect(res.status).toBe(200);
  });

  it("parol almashganda parallel ketayotgan eski parolli login sessiyasi tirik qolmaydi", async () => {
    const user = await signUp(t, PASSWORD);
    const { email } = user;
    let changed = false;
    const change = user.agent
      .put('/api/v1/auth/password')
      .send({ newPassword: 'brand-new-pw' })
      .then((r) => {
        changed = true;
        return r;
      });
    const logins: Promise<request.Response>[] = [];
    while (!changed && logins.length < 9) {
      logins.push(post('login', { email, password: PASSWORD }).then((r) => r));
      await new Promise((r) => setTimeout(r, 25));
    }
    expect((await change).status).toBe(200);
    const cookies = (await Promise.all(logins))
      .filter((r) => r.status === 200)
      .map((r) => r.headers['set-cookie']![0]!.split(';')[0]!);
    const alive = [];
    for (const cookie of cookies) {
      alive.push((await http().get('/api/v1/auth/me').set('Cookie', cookie)).status);
    }
    expect(alive).not.toContain(200);
  });
});
