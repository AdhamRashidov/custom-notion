import { randomUUID } from 'node:crypto';
import type { PageDto } from '@nova/shared';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signUp, startApp, type TestApp } from '../helpers.js';

let app: TestApp;
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
beforeAll(async () => {
  app = await startApp();
});
afterAll(async () => {
  await app.app.close();
  await db.end();
});

/** Chuqur zanjirni to'g'ridan-to'g'ri bazaga yozadi (API orqali ham shunday qurish mumkin). */
async function chain(workspaceId: string, depth: number): Promise<string[]> {
  const ids = Array.from({ length: depth }, () => randomUUID());
  await db.query(
    `insert into pages (id, workspace_id, parent_id, title, position)
     select id, $1, parent, 'p', 'a0' from unnest($2::uuid[], $3::uuid[]) as t(id, parent)`,
    [workspaceId, ids, [null, ...ids.slice(0, -1)]],
  );
  return ids;
}

describe('red: sahifalar daraxti', () => {
  it("ota butunlay o'chirilganda alohida trash'langan bola Trash'da qoladi", async () => {
    const u = await signUp(app);
    const root = await u.createPage('root');
    const solo = await u.createPage('solo', root.id);
    await u.call('post', `/pages/${solo.id}/trash`);
    await u.call('post', `/pages/${root.id}/trash`);
    await u.call('delete', `/pages/${root.id}`);
    expect(await u.trashTitles()).toEqual(['solo']);
  });

  it.each([500, 1000, 2000, 5000])("%i darajali daraxt butunlay o'chiriladi", async (depth) => {
    const u = await signUp(app);
    const [rootId] = await chain(u.workspace.id, depth);
    await u.call('post', `/pages/${rootId}/trash`, {}, 200);
    const t = Date.now();
    await u.call('delete', `/pages/${rootId}`, undefined, 200);
    console.log('delete chain', depth, Date.now() - t, 'ms');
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
    await u.call('post', `/pages/${a.id}/move`, { parentId: null, afterId: b.id.toUpperCase() }, 200);
    expect(await u.titles()).toEqual(['B', 'A']);
  });

  it('katta harfli workspace id bilan ichki sahifa yaratiladi', async () => {
    const u = await signUp(app);
    const a = await u.createPage('A');
    const path = `/workspaces/${u.workspace.id.toUpperCase()}/pages`;
    const page = await u.call<PageDto>('post', path, { title: 'B', parentId: a.id }, 201);
    expect(page.workspaceId).toBe(u.workspace.id);
  });

  it("bitta joyga ko'p marta ko'chirish kalitni index chegarasidan oshirmaydi", async () => {
    const u = await signUp(app);
    const [a, b, x, y] = [
      await u.createPage('A'),
      await u.createPage('B'),
      await u.createPage('X'),
      await u.createPage('Y'),
    ];
    void b;
    // X va Y navbat bilan A dan keyinga: haqiqiy API orqali o'sish tezligi
    for (let i = 0; i < 300; i++) {
      const p = i % 2 ? x : y;
      await u.call('post', `/pages/${p.id}/move`, { parentId: null, afterId: a.id }, 200);
    }
    const { rows } = await db.query('select max(length(position)) l from pages where workspace_id=$1', [u.workspace.id]);
    console.log('key length after 300 moves', rows[0].l);
    expect(rows[0].l).toBeLessThan(30);
  });
});
