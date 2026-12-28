import type { PageContentDto, PageContentSavedDto, PageDto } from '@nova/shared';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Database } from '../src/shared/infrastructure/database/database.js';
import { browser, signUp, startApp, type TestApp } from './helpers.js';

let app: TestApp;
beforeAll(async () => {
  app = await startApp();
});
afterAll(() => app.app.close());

const text = (id: string, content: string) => ({ id, type: 'paragraph', content, children: [] });

async function setup() {
  const user = await signUp(app);
  const page = await user.createPage('A');
  const path = `/pages/${page.id}/content`;
  return {
    user,
    page,
    path,
    read: () => user.call<PageContentDto>('get', path),
    save: (blocks: unknown[], version: number, status = 200) =>
      user.call<PageContentSavedDto>('put', path, { blocks, version }, status),
  };
}

/** `levels` marta ichma-ich joylashgan blok. */
const nested = (levels: number): object =>
  levels === 1 ? text('leaf', '') : { ...text('b', ''), children: [nested(levels - 1)] };

describe('sahifa kontenti', () => {
  it("bo'sh sahifa, saqlash va qayta o'qish", async () => {
    const { read, save } = await setup();
    expect(await read()).toEqual({ blocks: [], version: 0 });
    const blocks = [text('1', 'salom'), nested(5)];
    expect(await save(blocks, 0)).toEqual({ version: 1 });
    expect(await read()).toEqual({ blocks, version: 1 });
    expect(await save([], 1)).toEqual({ version: 2 });
  });

  it('eski versiya ustidan yozilgan tahrir yangisini bosib ketmaydi', async () => {
    const { read, save } = await setup();
    await save([text('1', 'birinchi')], 0);
    await save([text('1', 'kech')], 0, 409);
    await save([text('1', 'kech')], 7, 409);
    expect(await read()).toEqual({ blocks: [text('1', 'birinchi')], version: 1 });
  });

  it('bir vaqtdagi ikki saqlashdan faqat bittasi yoziladi', async () => {
    const { user, path } = await setup();
    const put = (version: number, id: string) =>
      user.agent.put(`/api/v1${path}`).send({ blocks: [text(id, '')], version });
    const first = await Promise.all([put(0, 'a'), put(0, 'b')]);
    const second = await Promise.all([put(1, 'a'), put(1, 'b')]);
    expect(first.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(second.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it("begona ko'rmaydi va yozmaydi", async () => {
    const { path } = await setup();
    const stranger = await signUp(app);
    await stranger.call('get', path, undefined, 404);
    await stranger.call('put', path, { blocks: [], version: 0 }, 404);
  });

  it("trash'da o'qiladi, lekin yozilmaydi; tiklansa kontenti joyida", async () => {
    const { user, page, read, save } = await setup();
    await save([text('1', 'x')], 0);
    await user.call('post', `/pages/${page.id}/trash`);
    await save([], 1, 400);
    expect((await read()).version).toBe(1);
    await user.call('post', `/pages/${page.id}/restore`);
    expect((await read()).blocks).toHaveLength(1);
  });

  it('saqlash sahifaning tahrirlangan vaqtini yangilaydi, konflikt esa yangilamaydi', async () => {
    const { user, page, save } = await setup();
    const updatedAt = async () => (await user.call<PageDto>('get', `/pages/${page.id}`)).updatedAt;
    await save([], 0);
    const saved = await updatedAt();
    expect(saved > page.updatedAt).toBe(true);
    await save([text('1', 'kech')], 0, 409);
    expect(await updatedAt()).toBe(saved);
  });

  it("javobi yo'qolgan saqlash qayta yuborilsa konflikt bermaydi", async () => {
    const { read, save } = await setup();
    const blocks = [text('1', 'salom')];
    await save(blocks, 0);
    expect(await save(blocks, 0)).toEqual({ version: 1 });
    expect(await read()).toEqual({ blocks, version: 1 });
  });

  it("g'alati belgilar o'zgarmay saqlanadi", async () => {
    const { save, read } = await setup();
    const blocks = [{ ...text('1', 'a\u0000b\ud83d'), '\u0000k': 1 }];
    await save(blocks, 0);
    expect((await read()).blocks).toEqual(blocks);
  });

  it('juda katta sonlar hajmni shishirmaydi', async () => {
    const { page, read, save } = await setup();
    const blocks = [{ ...text('1', ''), n: Array<number>(1000).fill(1e308) }];
    await save(blocks, 0);
    expect((await read()).blocks).toEqual(blocks);
    const { rows } = await app.app
      .get(Database)
      .client.execute<{ size: number }>(
        sql`select length(blocks::text) as size from page_contents where page_id = ${page.id}`,
      );
    expect(rows[0]!.size).toBeLessThan(10_000);
  });

  it("katta body faqat kirgan foydalanuvchidan va faqat kontent yo'lida o'qiladi", async () => {
    const { user, page, path } = await setup();
    const body = { blocks: [text('1', 'x'.repeat(200_000))], version: 0 };
    await browser(app).put(`/api/v1${path}`).send(body).expect(401);
    await user.agent.patch(`/api/v1/pages/${page.id}`).send(body).expect(413);
    await user.agent.put(`/api/v1${path}`).send(body).expect(200);
  });

  it("noto'g'ri shakl, haddan ortiq chuqurlik va hajm 4xx beradi", async () => {
    const { user, path, save } = await setup();
    await save([{ type: 'paragraph' }], 0, 422);
    for (const version of [-1, 2 ** 31 - 1, Number.MAX_SAFE_INTEGER]) await save([], version, 422);
    await save([], 2 ** 31 - 2, 409);
    await save([nested(100)], 0);
    const deep = '[{"id":"1","type":"p","children":'.repeat(10_000) + '[]' + '}]'.repeat(10_000);
    await user.agent
      .put(`/api/v1${path}`)
      .set('content-type', 'application/json')
      .send(`{"version":1,"blocks":${deep}}`)
      .expect(422);
    await save([text('1', 'x'.repeat(5_300_000))], 1, 413);
  });
});
