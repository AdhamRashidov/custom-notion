import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { browser, newEmail, newIp, signUp, startApp, type TestApp } from './helpers.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(() => t.app.close());

type Browser = ReturnType<typeof browser>;
const PASSWORD = 'correct-horse';
const wrongOf = (code: string) => (code === '000000' ? '111111' : '000000');
const start = (web: Browser, email: string) => web.post('/api/v1/auth/start').send({ email });
const verify = (web: Browser, email: string, code: string) =>
  web.post('/api/v1/auth/code/verify').send({ email, code });

describe("kod so'ragan brauzerga bog'langan", () => {
  it("begona odamning xato urinishlari va o'z kodi jabrlanuvchining kodini o'ldirmaydi", async () => {
    const { email } = await signUp(t);
    const victim = browser(t);
    await start(victim, email).expect(200);
    const code = t.mailer.codes.get(email)!;
    const stranger = browser(t);
    for (let i = 0; i < 5; i++) await verify(stranger, email, wrongOf(code)).expect(400);
    await start(stranger, email).expect(200);
    const theirs = t.mailer.codes.get(email)!;
    for (let i = 0; i < 5; i++) await verify(stranger, email, wrongOf(theirs)).expect(400);
    await verify(victim, email, code).expect(200);
  });

  it("to'g'ri kod ham boshqa brauzerda yoki boshqa email bilan ishlamaydi", async () => {
    const email = newEmail();
    const owner = browser(t);
    await start(owner, email).expect(200);
    const code = t.mailer.codes.get(email)!;
    await verify(browser(t), email, code).expect(400);
    await verify(owner, newEmail(), code).expect(400);
    await verify(owner, email, code).expect(200);
  });
});

describe('xat yuborish', () => {
  it("kod urinishlari tugagach qayta so'ralsa darhol yangi xat ketadi", async () => {
    const email = newEmail();
    const web = browser(t);
    await start(web, email).expect(200);
    const code = t.mailer.codes.get(email)!;
    for (let i = 0; i < 5; i++) await verify(web, email, wrongOf(code)).expect(400);
    const { sent } = t.mailer;
    await web.post('/api/v1/auth/code').send({ email }).expect(200);
    expect(t.mailer.sent).toBe(sent + 1);
    await verify(web, email, t.mailer.codes.get(email)!).expect(200);
  });

  it("emailini to'g'rilagan odam 30 soniya kutmaydi", async () => {
    const web = browser(t);
    await start(web, newEmail()).expect(200);
    const email = newEmail();
    await start(web, email).expect(200);
    await verify(web, email, t.mailer.codes.get(email)!).expect(200);
  });

  it('yetib bormagan xatlar soatlik limitni yemaydi', async () => {
    const email = newEmail();
    const web = browser(t);
    const original = t.mailer.sendCode;
    t.mailer.sendCode = () => Promise.reject(new Error('smtp down'));
    try {
      for (let i = 0; i < 6; i++) await start(web, email).expect(500);
    } finally {
      t.mailer.sendCode = original;
    }
    await start(web, email).expect(200);
  });

  it('bitta manzildan turli emaillarga yuborish cheklanadi', async () => {
    const ip = newIp();
    const statuses: number[] = [];
    for (let i = 0; i < 100; i++) statuses.push((await start(browser(t, ip), newEmail())).status);
    expect(statuses).toContain(429);
  });

  it('turli manzillardan bitta emailga yuborish ham cheklanadi', async () => {
    const email = newEmail();
    const statuses: number[] = [];
    for (let i = 0; i < 21; i++) statuses.push((await start(browser(t), email)).status);
    expect(statuses.indexOf(429)).toBe(20);
  });
});

describe('parol urinishlari', () => {
  it('bitta manzildan turli emailga parol sinash (spraying) cheklanadi', async () => {
    const web = browser(t);
    const login = () =>
      web.post('/api/v1/auth/login').send({ email: newEmail(), password: PASSWORD });
    const statuses: number[] = [];
    for (let batch = 0; batch < 8; batch++) {
      const res = await Promise.all(Array.from({ length: 5 }, login));
      statuses.push(...res.map((r) => r.status));
    }
    expect(statuses).toContain(429);
  });

  it('begona manzildagi urinishlar egasini bloklamaydi', async () => {
    const { email } = await signUp(t, PASSWORD);
    const login = (web: Browser, password: string) =>
      web.post('/api/v1/auth/login').send({ email, password });
    const stranger = browser(t);
    for (let i = 0; i < 10; i++) await login(stranger, 'x').expect(400);
    await login(stranger, PASSWORD).expect(429);
    await login(browser(t), PASSWORD).expect(200);
  });
});
