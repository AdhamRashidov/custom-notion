import { ACTIVE_USER_HEADER, type AccountDto, type UserDto } from '@nova/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { browser, newEmail, signUp, startApp, type TestApp } from './helpers.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(() => t.app.close());

/** Bitta brauzerda ketma-ket ochilgan ikki hisob; ikkinchisi faol. */
async function setup() {
  const agent = browser(t);
  const first = await signUp(t, 'correct-horse', { agent });
  const firstId = (await first.call<UserDto>('get', '/auth/me')).id;
  const second = await signUp(t, undefined, { agent });
  const secondId = (await second.call<UserDto>('get', '/auth/me')).id;
  const { call } = second;
  const me = async () => (await call<UserDto>('get', '/auth/me')).id;
  const accounts = () => call<AccountDto[]>('get', '/auth/accounts');
  return { agent, call, first, firstId, secondId, me, accounts };
}

describe('bir brauzerda bir nechta hisob', () => {
  it("ikkalasi ro'yxatda o'z workspace'lari bilan, almashtirish ishlaydi", async () => {
    const { agent, call, firstId, secondId, me, accounts } = await setup();
    const list = await accounts();
    expect(list.map((a) => [a.id, a.isCurrent, a.workspaces.length])).toEqual([
      [secondId, true, 1],
      [firstId, false, 1],
    ]);
    expect(JSON.stringify(list)).not.toMatch(/token|hash/i);
    await call('post', `/auth/accounts/${firstId}/switch`);
    expect(await me()).toBe(firstId);
    const stranger = await signUp(t);
    const strangerId = (await stranger.call<UserDto>('get', '/auth/me')).id;
    await call('post', `/auth/accounts/${strangerId}/switch`, {}, 404);
    await agent.get('/api/v1/auth/me').set(ACTIVE_USER_HEADER, strangerId).expect(401);
  });

  it('boshqa oyna hisobni almashtirsa ham bu oyna o`z hisobida qoladi', async () => {
    const { agent, call, firstId, secondId } = await setup();
    await call('post', `/auth/accounts/${firstId}/switch`);
    const res = await agent.get('/api/v1/auth/me').set(ACTIVE_USER_HEADER, secondId).expect(200);
    expect(res.body.data.id).toBe(secondId);
  });

  it("chiqish faqat joriy hisobdan; 'hammasidan' esa barchasidan", async () => {
    const { agent, call, firstId, secondId, me, accounts } = await setup();
    await call('post', '/auth/logout');
    expect(await me()).toBe(firstId);
    expect(await accounts()).toHaveLength(1);
    await agent.get('/api/v1/auth/me').set(ACTIVE_USER_HEADER, secondId).expect(401);
    await call('post', '/auth/logout/all');
    await call('get', '/auth/me', undefined, 401);
  });

  it('bir hisobga qayta kirilsa ikkilanmaydi va eski sessiyasi yopiladi', async () => {
    const { agent, first, call, accounts, firstId } = await setup();
    const credentials = { email: first.email, password: 'correct-horse' };
    await agent.post('/api/v1/auth/login').send(credentials).expect(200);
    expect((await accounts()).map((a) => a.id)[0]).toBe(firstId);
    expect(await accounts()).toHaveLength(2);
    expect(await call('get', '/auth/sessions')).toHaveLength(1);
  });

  it("5 tadan ortig'i yopiladi", async () => {
    const agent = browser(t);
    for (let i = 0; i < 6; i++) {
      const email = newEmail();
      await agent.post('/api/v1/auth/start').send({ email }).expect(200);
      const code = t.mailer.codes.get(email);
      await agent.post('/api/v1/auth/code/verify').send({ email, code }).expect(200);
    }
    const res = await agent.get('/api/v1/auth/accounts').expect(200);
    expect(res.body.data).toHaveLength(5);
  });

  it('qo`lda yozilgan uzun cookie`dan faqat 5 ta token tekshiriladi', async () => {
    const { agent, firstId } = await setup();
    const junk = Array.from({ length: 200 }, (_, i) => `soxta${i}`);
    const res = await agent.get('/api/v1/auth/accounts').expect(200);
    expect(res.body.data).toHaveLength(2);
    agent.jar.setCookie(`nova_accounts=${junk.join()}`, '127.0.0.1', '/');
    const after = await agent.get('/api/v1/auth/accounts').expect(200);
    expect(after.body.data.map((a: AccountDto) => a.id)).not.toContain(firstId);
  });
});
