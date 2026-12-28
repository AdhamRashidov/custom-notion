import type { PageDto } from '@nova/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signUp, startApp, type TestApp } from '../helpers.js';

let app: TestApp;
beforeAll(async () => {
  app = await startApp();
});
afterAll(() => app.app.close());

describe('red: kiruvchi matn', () => {
  it('sarlavhadagi null bayt 500 bermaydi', async () => {
    const u = await signUp(app);
    const p = await u.createPage('A');
    const res = await u.agent.patch(`/api/v1/pages/${p.id}`).send({ title: 'a\u0000b' });
    expect(res.status).toBeLessThan(500);
  });

  it('ikonkadagi null bayt 500 bermaydi', async () => {
    const u = await signUp(app);
    const res = await u.agent
      .post(`/api/v1/workspaces/${u.workspace.id}/pages`)
      .send({ icon: '\u0000' });
    expect(res.status).toBeLessThan(500);
  });

  it('workspace nomidagi null bayt 500 bermaydi', async () => {
    const u = await signUp(app);
    const create = await u.agent.post('/api/v1/workspaces').send({ name: 'a\u0000b' });
    const rename = await u.agent
      .patch(`/api/v1/workspaces/${u.workspace.id}`)
      .send({ name: 'a\u0000b' });
    expect([create.status, rename.status].filter((s) => s >= 500)).toEqual([]);
  });

  it('yaratish javobi saqlangan qiymatga teng (yolgiz surrogat)', async () => {
    const u = await signUp(app);
    const res = await u.agent
      .post(`/api/v1/workspaces/${u.workspace.id}/pages`)
      .set('content-type', 'application/json')
      .send('{"title":"x\\ud83d"}');
    if (res.status === 422) return;
    const created = (res.body as { data: PageDto }).data;
    const stored = await u.call<PageDto>('get', `/pages/${created.id}`);
    expect(created.title).toBe(stored.title);
  });

  it.each(['not an emoji', '<b>x</b>', ' ', '\u200b'])('emoji bolmagan ikonka %j rad etiladi', async (icon) => {
    const u = await signUp(app);
    const p = await u.createPage('A');
    const res = await u.agent.patch(`/api/v1/pages/${p.id}`).send({ icon });
    expect(res.status).toBe(422);
  });

  it.each(['👩🏽‍❤️‍💋‍👨🏿', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '👨‍👩‍👧‍👦', '1️⃣'])('haqiqiy emoji %s qabul qilinadi', async (icon) => {
    const u = await signUp(app);
    const p = await u.createPage('A');
    await u.call('patch', `/pages/${p.id}`, { icon }, 200);
  });
});
