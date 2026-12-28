import type { PageDto } from '@nova/shared';
import { generateKeyBetween } from 'fractional-indexing';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MAX_POSITION_LENGTH } from '../src/modules/page/domain/ordering.js';
import { signUp, startApp, type TestApp } from './helpers.js';

let app: TestApp;
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
beforeAll(async () => {
  app = await startApp();
});
afterAll(async () => {
  await app.app.close();
  await db.end();
});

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

  it("ota butunlay o'chirilganda alohida trash'langan bola Trash'da qoladi", async () => {
    const u = await signUp(app);
    const root = await u.createPage('root');
    const solo = await u.createPage('solo', root.id);
    await u.call('post', `/pages/${solo.id}/trash`);
    await u.call('post', `/pages/${root.id}/trash`);
    await u.call('delete', `/pages/${root.id}`);
    expect(await u.trashTitles()).toEqual(['solo']);
  });

  it("o'zidan keyin joylash o'rnini o'zgartirmaydi", async () => {
    const u = await signUp(app);
    const [a] = [await u.createPage('A'), await u.createPage('B')];
    await u.call('post', `/pages/${a.id}/move`, { parentId: null, afterId: a.id }, 200);
    expect(await u.titles()).toEqual(['A', 'B']);
  });

  it('katta harfli UUID ham bir xil sahifani bildiradi', async () => {
    const u = await signUp(app);
    const [a, b] = [await u.createPage('A'), await u.createPage('B')];
    await u.call(
      'post',
      `/pages/${a.id}/move`,
      { parentId: null, afterId: b.id.toUpperCase() },
      200,
    );
    expect(await u.titles()).toEqual(['B', 'A']);
  });

  it('katta harfli workspace id bilan ichki sahifa yaratiladi', async () => {
    const u = await signUp(app);
    const a = await u.createPage('A');
    const path = `/workspaces/${u.workspace.id.toUpperCase()}/pages`;
    const page = await u.call<PageDto>('post', path, { title: 'B', parentId: a.id }, 201);
    expect(page.workspaceId).toBe(u.workspace.id);
  });

  it("kalit juda uzayib ketganda ham sahifani shu joyga qo'yish mumkin", async () => {
    const u = await signUp(app);
    const [a, b] = [await u.createPage('A'), await u.createPage('B')];
    const movers = [await u.createPage('C'), await u.createPage('D')];
    // Bir oraliqqa 16 000 marta joylash natijasi (takrorlanuvchan psevdotasodifiy yo'nalish)
    let [lo, hi, seed] = [a.position, b.position, 7];
    for (let i = 0; i < 17_000; i++) {
      const key = generateKeyBetween(lo, hi);
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      if ((seed >>> 16) & 1) lo = key;
      else hi = key;
      if (key.length > 2650) break;
    }
    await db.query('update pages set position = $2 where id = $1', [a.id, lo]);
    await db.query('update pages set position = $2 where id = $1', [b.id, hi]);
    let after = a.id;
    for (let i = 0; i < 120; i++) {
      const { id } = movers[i % 2]!;
      await u.call('post', `/pages/${id}/move`, { parentId: null, afterId: after }, 200);
      after = id;
    }
    expect(await u.titles()).toEqual(['A', 'C', 'D', 'B']);
    const { rows } = await db.query<{ longest: number }>(
      'select max(length(position)) as longest from pages where workspace_id = $1',
      [u.workspace.id],
    );
    expect(rows[0]!.longest).toBeLessThanOrEqual(MAX_POSITION_LENGTH);
  });

  it("parallel sarlavha va ikonka tahriri bir-birini o'chirib yubormaydi", async () => {
    const u = await signUp(app);
    const page = await u.createPage('A');
    for (let i = 0; i < 10; i++) {
      const icon = i % 2 ? '🚀' : '🌍';
      await Promise.all([
        u.call('patch', `/pages/${page.id}`, { title: String(i) }, 200),
        u.call('patch', `/pages/${page.id}`, { icon }, 200),
      ]);
      const saved = await u.call<PageDto>('get', `/pages/${page.id}`);
      expect(saved).toMatchObject({ title: String(i), icon });
    }
  });

  it("ota o'chirilganda ajratilgan sahifalar turli joy oladi va bolalari bilan tiklanadi", async () => {
    const u = await signUp(app);
    await u.createPage('top');
    const root = await u.createPage('root');
    const mid = await u.createPage('mid', root.id);
    const [x, y] = [await u.createPage('x', root.id), await u.createPage('y', mid.id)];
    const leaf = await u.createPage('leaf', y.id);
    for (const { id } of [x, y, root]) await u.call('post', `/pages/${id}/trash`, {}, 200);
    await u.call('delete', `/pages/${root.id}`, undefined, 200);
    await u.call('get', `/pages/${mid.id}`, undefined, 404);

    const restored = [
      await u.call<PageDto>('post', `/pages/${x.id}/restore`, {}, 200),
      await u.call<PageDto>('post', `/pages/${y.id}/restore`, {}, 200),
    ];
    expect(restored.map((p) => p.parentId)).toEqual([null, null]);
    expect(new Set(restored.map((p) => p.position)).size).toBe(2);
    expect((await u.titles()).sort()).toEqual(['top', 'x', 'y']);
    expect(await u.titles(y.id)).toEqual(['leaf']);
    // Kalitlar takrorlanmagan: orasiga joylash ishlaydi
    await u.call('post', `/pages/${leaf.id}/move`, { parentId: null, afterId: x.id }, 200);
  });

  it("boshqa ota ostida o'zidan keyin joylash rad etiladi", async () => {
    const u = await signUp(app);
    const [a, b] = [await u.createPage('A'), await u.createPage('B')];
    await u.call('post', `/pages/${a.id}/move`, { parentId: b.id, afterId: a.id }, 400);
  });
});
