import type { PageDto, SessionDto, UserDto, WorkspaceDto } from '@nova/shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newEmail, signUp, startApp, type TestApp } from './helpers.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(() => t.app.close());

const http = () => request(t.app.getHttpServer());
const post = (path: string, body: object) => http().post(`/api/v1/auth/${path}`).send(body);
const PASSWORD = 'correct-horse';
const wrongOf = (code: string) => (code === '000000' ? '111111' : '000000');

async function requestCode(email: string): Promise<string> {
  await post('start', { email }).expect(200);
  return t.mailer.codes.get(email)!;
}

describe('email kodi', () => {
  it("yangi foydalanuvchini yaratadi va onboarding'dan o'tkazadi", async () => {
    const email = newEmail();
    const agent = request.agent(t.app.getHttpServer());
    const code = await requestCode(email);
    const res = await agent.post('/api/v1/auth/code/verify').send({ email, code }).expect(200);
    expect(res.headers['set-cookie']?.[0]).toMatch(/HttpOnly.*SameSite=Lax/);
    expect(res.body.data).toEqual({
      id: expect.any(String),
      name: '',
      email,
      onboarded: false,
      hasPassword: false,
    });
    const profile = { name: 'Ali', useCase: 'work', workspaceName: 'Ali HQ' };
    const results = await Promise.all([
      agent.post('/api/v1/auth/onboarding').send(profile),
      agent.post('/api/v1/auth/onboarding').send(profile),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const list = await agent.get('/api/v1/workspaces').expect(200);
    expect(list.body.data.map((w: WorkspaceDto) => w.name)).toEqual(['Ali HQ']);
  });

  it('kod bir marta ishlaydi, parallel yuborilsa ham', async () => {
    const email = newEmail();
    const code = await requestCode(email);
    const all = await Promise.all([1, 2, 3].map(() => post('code/verify', { email, code })));
    expect(all.map((r) => r.status).sort()).toEqual([200, 400, 400]);
  });

  it("5 ta xato urinishdan keyin to'g'ri kod ham rad etiladi", async () => {
    const email = newEmail();
    const code = await requestCode(email);
    for (let i = 0; i < 5; i++) {
      await post('code/verify', { email, code: wrongOf(code) }).expect(400);
    }
    await post('code/verify', { email, code }).expect(400);
  });

  it('30 soniya ichida ikkinchi xat yuborilmaydi, lekin kirgandan keyin yangi kod ketadi', async () => {
    const email = newEmail();
    const code = await requestCode(email);
    const { sent } = t.mailer;
    await post('code', { email }).expect(200);
    expect(t.mailer.sent).toBe(sent);
    await post('code/verify', { email, code }).expect(200);
    await requestCode(email);
    expect(t.mailer.sent).toBe(sent + 1);
  });

  it('soatiga 6 tadan ortiq kod yuborilmaydi', async () => {
    const email = newEmail();
    for (let i = 0; i < 6; i++) {
      const code = await requestCode(email);
      await post('code/verify', { email, code }).expect(200);
    }
    await post('start', { email }).expect(429);
  });
});

describe('parol', () => {
  it("paroli bor hisobdan parol so'raydi, email registri ahamiyatsiz", async () => {
    const { email } = await signUp(t, PASSWORD);
    const { sent } = t.mailer;
    const res = await post('start', { email: email.toUpperCase() }).expect(200);
    expect(res.body.data).toEqual({ next: 'password' });
    expect(t.mailer.sent).toBe(sent);
    await post('login', { email, password: 'wrong' }).expect(400);
    const login = await post('login', { email, password: PASSWORD }).expect(200);
    expect(login.body.data).toMatchObject({ hasPassword: true, onboarded: true });
  });

  it('parolsiz va mavjud emaslar bir xil javob oladi; urinishlar cheklangan', async () => {
    const { email } = await signUp(t);
    const none = await post('login', { email, password: PASSWORD }).expect(400);
    const missing = await post('login', { email: newEmail(), password: PASSWORD }).expect(400);
    expect(none.body).toEqual(missing.body);
    for (let i = 0; i < 9; i++) await post('login', { email, password: 'x' }).expect(400);
    await post('login', { email, password: 'x' }).expect(429);
  });

  it('almashtirish joriy parolni talab qiladi va boshqa qurilmalarni chiqaradi', async () => {
    const user = await signUp(t, PASSWORD);
    const device = request.agent(t.app.getHttpServer());
    await device
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: PASSWORD })
      .expect(200);
    const change = (body: object) => device.put('/api/v1/auth/password').send(body);
    await change({ newPassword: 'new-password' }).expect(400);
    await change({ currentPassword: 'wrong', newPassword: 'new-password' }).expect(400);
    await change({ currentPassword: PASSWORD, newPassword: 'new-password' }).expect(200);
    await device.get('/api/v1/auth/me').expect(200);
    await user.call('get', '/auth/me', undefined, 401);
    await post('login', { email: user.email, password: PASSWORD }).expect(400);
  });

  it('unutilgan parol email kodi orqali tiklanadi', async () => {
    const user = await signUp(t, PASSWORD);
    const { email } = user;
    await post('code', { email }).expect(200);
    const device = request.agent(t.app.getHttpServer());
    const code = t.mailer.codes.get(email);
    await device.post('/api/v1/auth/code/verify').send({ email, code }).expect(200);
    await device.put('/api/v1/auth/password').send({ newPassword: 'brand-new-pw' }).expect(200);
    await post('login', { email, password: 'brand-new-pw' }).expect(200);
  });
});

describe('Google', () => {
  const signIn = async (profile: { subject: string; email: string; name: string }) => {
    const agent = request.agent(t.app.getHttpServer());
    t.google.profile = profile;
    await agent.get('/api/v1/auth/google').expect(302);
    const res = await agent.get('/api/v1/auth/google/callback?code=c&state=s').expect(302);
    expect(res.headers.location).toBe('http://localhost:3000/');
    return (await agent.get('/api/v1/auth/me').expect(200)).body.data as UserDto;
  };

  it("mavjud emailga ulanadi va keyin email o'zgarsa ham o'sha hisobni topadi", async () => {
    const { email, call } = await signUp(t);
    const me = await call<UserDto>('get', '/auth/me');
    const subject = newEmail();
    expect((await signIn({ subject, email: email.toUpperCase(), name: 'G' })).id).toBe(me.id);
    expect((await signIn({ subject, email: newEmail(), name: 'G' })).id).toBe(me.id);
  });

  it("yangi foydalanuvchi ismi Google'dan olinadi", async () => {
    const email = newEmail();
    const user = await signIn({ subject: email, email, name: 'Vali' });
    expect(user).toMatchObject({ email, name: 'Vali', onboarded: false });
  });

  it("begona state yoki cookie'siz qaytish kirgizmaydi", async () => {
    const agent = request.agent(t.app.getHttpServer());
    const callback = '/api/v1/auth/google/callback?code=c&state=';
    const direct = await agent.get(`${callback}s`).expect(302);
    expect(direct.headers.location).toContain('/login?error=google');
    await agent.get('/api/v1/auth/google').expect(302);
    await agent.get(`${callback}evil`).expect(302);
    await agent.get('/api/v1/auth/me').expect(401);
  });
});

describe('sessiyalar', () => {
  it("ro'yxatlaydi, bittasini va qolganlarini chiqaradi; begonaga tegmaydi", async () => {
    const user = await signUp(t, PASSWORD);
    const other = await signUp(t);
    const devices = [request.agent(t.app.getHttpServer()), request.agent(t.app.getHttpServer())];
    for (const d of devices) {
      await d
        .post('/api/v1/auth/login')
        .send({ email: user.email, password: PASSWORD })
        .expect(200);
    }
    const list = await user.call<SessionDto[]>('get', '/auth/sessions');
    expect(list).toHaveLength(3);
    expect(list.filter((s) => s.isCurrent)).toHaveLength(1);
    const target = list.find((s) => !s.isCurrent)!;
    await other.call('delete', `/auth/sessions/${target.id}`);
    expect(await user.call('get', '/auth/sessions')).toHaveLength(3);
    await user.call('delete', `/auth/sessions/${target.id}`);
    expect(await user.call('get', '/auth/sessions')).toHaveLength(2);
    await user.call('delete', '/auth/sessions');
    expect(await user.call('get', '/auth/sessions')).toHaveLength(1);
    for (const d of devices) await d.get('/api/v1/auth/me').expect(401);
  });

  it('chiqqandan keyin eski token ishlamaydi', async () => {
    const email = newEmail();
    const code = await requestCode(email);
    const res = await post('code/verify', { email, code }).expect(200);
    const cookie = res.headers['set-cookie']![0]!.split(';')[0]!;
    const withCookie = (r: request.Test) => r.set('Cookie', cookie);
    await withCookie(http().get('/api/v1/auth/me')).expect(200);
    await withCookie(http().post('/api/v1/auth/logout')).expect(200);
    await withCookie(http().get('/api/v1/auth/me')).expect(401);
  });
});

describe('umumiy himoya', () => {
  it("sessiyasiz 401, yaroqsiz ma'lumot 422, HTML forma (CSRF) o'tmaydi", async () => {
    await http().get('/api/v1/workspaces').expect(401);
    const bad = await post('code/verify', { email: 'x', code: '12' }).expect(422);
    expect(Object.keys(bad.body.error.fields)).toEqual(['email', 'code']);
    const { email } = await signUp(t, PASSWORD);
    await http()
      .post('/api/v1/auth/login')
      .type('form')
      .send({ email, password: PASSWORD })
      .expect(422);
  });

  it("javoblarda maxfiy maydonlar yo'q", async () => {
    const user = await signUp(t, PASSWORD);
    await user.createPage('A');
    const body = JSON.stringify([
      await user.call<UserDto>('get', '/auth/me'),
      await user.call<SessionDto[]>('get', '/auth/sessions'),
      await user.call<PageDto[]>('get', `/workspaces/${user.workspace.id}/pages`),
    ]);
    expect(body).not.toMatch(/hash|token/i);
  });
});
