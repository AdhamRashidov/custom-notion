import type { PageDto } from '@nova/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signUp, startApp, type TestApp } from './helpers.js';

let app: TestApp;
beforeAll(async () => {
  app = await startApp();
});
afterAll(() => app.app.close());

describe('pages', () => {
  it("yaratadi, tahrirlaydi va sevimlilarga qo'shadi", async () => {
    const u = await signUp(app);
    const page = await u.createPage('A');
    await u.call('patch', `/pages/${page.id}`, { icon: '🚀' });
    await u.call('patch', `/pages/${page.id}`, { title: 'B' });
    await u.call('put', `/pages/${page.id}/favorite`);
    await u.call('put', `/pages/${page.id}/favorite`);
    expect(await u.call<PageDto>('get', `/pages/${page.id}`)).toMatchObject({
      title: 'B',
      icon: '🚀',
      isFavorite: true,
    });
    await u.call('patch', `/pages/${page.id}`, {}, 422);
  });

  it("ko'chiradi va o'z ichiga ko'chirishni taqiqlaydi", async () => {
    const u = await signUp(app);
    const [a, b, c] = [await u.createPage('A'), await u.createPage('B'), await u.createPage('C')];
    await u.call('post', `/pages/${c.id}/move`, { parentId: null, afterId: null });
    expect(await u.titles()).toEqual(['C', 'A', 'B']);
    await u.call('post', `/pages/${c.id}/move`, { parentId: null, afterId: a.id });
    expect(await u.titles()).toEqual(['A', 'C', 'B']);
    await u.call('post', `/pages/${b.id}/move`, { parentId: a.id, afterId: null });
    expect(await u.titles(a.id)).toEqual(['B']);
    await u.call('post', `/pages/${a.id}/move`, { parentId: b.id, afterId: null }, 400);
    await u.call('post', `/pages/${a.id}/move`, { parentId: a.id, afterId: null }, 400);
  });

  it('parallel yaratilganda pozitsiyalar takrorlanmaydi', async () => {
    const u = await signUp(app);
    const pages = await Promise.all(Array.from({ length: 12 }, (_, i) => u.createPage(String(i))));
    expect(new Set(pages.map((p) => p.position)).size).toBe(12);
  });

  it("qarama-qarshi parallel ko'chirish sikl hosil qilmaydi", async () => {
    const u = await signUp(app);
    const [a, b] = [await u.createPage('A'), await u.createPage('B')];
    const results = await Promise.allSettled([
      u.call('post', `/pages/${a.id}/move`, { parentId: b.id, afterId: null }),
      u.call('post', `/pages/${b.id}/move`, { parentId: a.id, afterId: null }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await u.titles()).toHaveLength(1);
  });

  it('trash butun daraxtni oladi, alohida ochirilgan bola alohida qoladi', async () => {
    const u = await signUp(app);
    const root = await u.createPage('root');
    const child = await u.createPage('child', root.id);
    await u.createPage('grandchild', child.id);
    const solo = await u.createPage('solo', root.id);
    await u.call('post', `/pages/${solo.id}/trash`);
    await u.call('post', `/pages/${root.id}/trash`);
    expect(await u.titles()).toEqual([]);
    expect(await u.trashTitles()).toEqual(['root', 'solo']);
    await u.call('patch', `/pages/${child.id}`, { title: 'x' }, 400);
    await u.call('post', `/pages/${child.id}/restore`, {}, 400);

    // Otasi trash'da: solo ildizga tiklanadi
    await u.call('post', `/pages/${solo.id}/restore`);
    expect(await u.titles()).toEqual(['solo']);
    await u.call('post', `/pages/${root.id}/restore`);
    expect(await u.titles()).toEqual(['root', 'solo']);
    expect(await u.titles(root.id)).toEqual(['child']);
    expect(await u.titles(child.id)).toEqual(['grandchild']);
  });

  it("faqat trash'dagi sahifa butunlay o'chiriladi", async () => {
    const u = await signUp(app);
    const page = await u.createPage('A');
    const child = await u.createPage('B', page.id);
    await u.call('delete', `/pages/${page.id}`, undefined, 400);
    await u.call('post', `/pages/${page.id}/trash`);
    await u.call('delete', `/pages/${page.id}`);
    await u.call('get', `/pages/${child.id}`, undefined, 404);
  });

  it("begona foydalanuvchi hech narsani ko'rmaydi va o'zgartirmaydi", async () => {
    const [owner, stranger] = [await signUp(app), await signUp(app)];
    const page = await owner.createPage('secret');
    const ws = `/workspaces/${owner.workspace.id}`;
    const own = await stranger.createPage('own');
    const target = { parentId: page.id, afterId: null };
    await stranger.call('get', `/pages/${page.id}`, undefined, 404);
    await stranger.call('patch', `/pages/${page.id}`, { title: 'x' }, 404);
    await stranger.call('post', `/pages/${page.id}/trash`, {}, 404);
    await stranger.call('delete', `/pages/${page.id}`, undefined, 404);
    await stranger.call('put', `/pages/${page.id}/favorite`, {}, 404);
    await stranger.call('get', `${ws}/pages`, undefined, 404);
    await stranger.call('get', `${ws}/trash`, undefined, 404);
    await stranger.call('post', `${ws}/pages`, { title: 'x' }, 404);
    await stranger.call('patch', ws, { name: 'x' }, 404);
    await stranger.call('post', `/pages/${own.id}/move`, target, 404);
  });
});
