import { randomBytes, randomUUID } from 'node:crypto';
import { FILE_CHUNK_BYTES, FILE_MAX_BYTES, type FileDto, type PageDto } from '@nova/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { UnfinishedUploadsCleaner } from '../src/modules/file/infrastructure/unfinished-uploads.cleaner.js';
import { Database } from '../src/shared/infrastructure/database/database.js';
import { fileChunks, files } from '../src/shared/infrastructure/database/schema.js';
import { type Client, PNG, putChunk, startUpload, upload } from './files.js';
import { browser, signUp, startApp, type TestApp } from './helpers.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(() => t.app.close());

const url = (id: string) => `/api/v1/files/${id}`;
const binary = (req: ReturnType<Client['agent']['get']>) =>
  req.buffer(true).parse((res, done) => {
    const parts: Buffer[] = [];
    res.on('data', (part: Buffer) => parts.push(part));
    res.on('end', () => done(null, Buffer.concat(parts)));
  });
const db = () => t.app.get(Database).client;

async function setup() {
  const user = await signUp(t);
  const page = await user.createPage('Fayllar');
  return { user, page };
}

describe('yuklash', () => {
  it("bo'laklab yuklangan katta fayl aynan o'zi bo'lib qaytadi", async () => {
    const { user, page } = await setup();
    const data = Buffer.concat([PNG, randomBytes(FILE_CHUNK_BYTES * 2 + 77)]);
    const file = await upload(user, page.id, data, 'Ёз “rasmi”.png');
    expect(file).toMatchObject({ mime: 'image/png', size: data.length });
    const res = await binary(user.agent.get(url(file.id))).expect(200);
    expect(data.equals(res.body as Buffer)).toBe(true);
    expect(res.headers).toMatchObject({
      'content-length': String(data.length),
      'accept-ranges': 'bytes',
      'cache-control': 'private, no-cache, no-transform',
    });
    expect(res.headers['content-disposition']).toBe(
      `inline; filename="__ _rasmi_.png"; filename*=UTF-8''${encodeURIComponent('Ёз “rasmi”.png')}`,
    );
    await user.agent.get(url(file.id)).set('If-None-Match', res.headers.etag!).expect(304);
  });

  it("video o'rtasidan ham o'qiladi", async () => {
    const { user, page } = await setup();
    const data = randomBytes(FILE_CHUNK_BYTES + 500);
    const { id } = await upload(user, page.id, data);
    const get = (range: string) => binary(user.agent.get(url(id)).set('Range', range));
    const cases = [
      [0, 1],
      [FILE_CHUNK_BYTES - 5, FILE_CHUNK_BYTES + 5],
      [FILE_CHUNK_BYTES + 100, data.length - 1],
    ] as const;
    for (const [start, end] of cases) {
      const res = await get(`bytes=${start}-${end}`).expect(206);
      expect(data.subarray(start, end + 1).equals(res.body as Buffer)).toBe(true);
      expect(res.headers['content-range']).toBe(`bytes ${start}-${end}/${data.length}`);
    }
    const tail = await get('bytes=-10').expect(206);
    expect(data.subarray(-10).equals(tail.body as Buffer)).toBe(true);
    const outside = await get(`bytes=${data.length}-`).expect(416);
    expect(outside.headers['content-range']).toBe(`bytes */${data.length}`);
    await user.agent.get(url(id)).set('Range', 'bytes=0-1').set('If-Range', '"eski"').expect(200);
    const head = await user.agent.head(url(id)).expect(200);
    expect(head.headers['content-length']).toBe(String(data.length));
  });

  it('hajm, nom va id tekshiriladi', async () => {
    const { user, page } = await setup();
    await startUpload(user, page.id, { size: FILE_MAX_BYTES + 1 }, 422);
    await startUpload(user, page.id, { size: 0 }, 422);
    await startUpload(user, page.id, { size: 5, name: ' / ' }, 422);
    const id = await startUpload(user, page.id, { size: 10 });
    await startUpload(user, page.id, { id, size: 10 });
    await startUpload(user, page.id, { id, size: 11 }, 409);
  });

  it("bo'lak hajmi aniq bo'lishi shart, to'liq kelmagan fayl ochilmaydi", async () => {
    const { user, page } = await setup();
    const id = await startUpload(user, page.id, { size: 10 });
    expect((await putChunk(user, id, 0, Buffer.alloc(9))).status).toBe(400);
    expect((await putChunk(user, id, 0, Buffer.alloc(11))).status).toBe(400);
    expect((await putChunk(user, id, 1, Buffer.alloc(10))).status).toBe(400);
    await user.call('post', `/files/${id}/complete`, {}, 400);
    await user.agent.get(url(id)).expect(404);
    expect((await putChunk(user, id, 0, Buffer.alloc(10, 1))).status).toBe(200);
    // Qayta yuborilgan bo'lak avvalgisini almashtirmaydi
    expect((await putChunk(user, id, 0, Buffer.alloc(10, 2))).status).toBe(200);
    await user.call('post', `/files/${id}/complete`, {}, 200);
    await user.call('post', `/files/${id}/complete`, {}, 200);
    const res = await binary(user.agent.get(url(id))).expect(200);
    expect((res.body as Buffer).every((byte) => byte === 1)).toBe(true);
  });

  it('begona saytdan bo‘lak yuborib bo‘lmaydi', async () => {
    const { user, page } = await setup();
    const id = await startUpload(user, page.id, { size: 10 });
    const res = await putChunk(user, id, 0, Buffer.alloc(10), 'https://evil.example');
    expect(res.status).toBe(403);
    await user.agent
      .put(`${url(id)}/chunks/0`)
      .send(Buffer.alloc(10))
      .expect(403);
  });

  it("tashlab ketilgan yuklash bir kundan keyin o'chadi, tayyori qoladi", async () => {
    const { user, page } = await setup();
    const done = await upload(user, page.id);
    const id = await startUpload(user, page.id, { size: 10 });
    const cleaner = t.app.get(UnfinishedUploadsCleaner);
    await cleaner.clean();
    expect(await db().select().from(files).where(eq(files.id, id))).toHaveLength(1);
    await cleaner.clean(Date.now() + 25 * 60 * 60_000);
    expect(await db().select().from(files).where(eq(files.id, id))).toHaveLength(0);
    await user.agent.get(url(done.id)).expect(200);
  });
});

describe('xavfsizlik', () => {
  it.each([
    ['<html><script>alert(1)</script>', 'rasm.png', 'application/octet-stream'],
    ['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>', 'a.svg', 'image/svg+xml'],
    ['alert(document.cookie)', 'a.js', 'application/octet-stream'],
  ])('%s faol sahifa bo‘lib ochilmaydi', async (content, name, type) => {
    const { user, page } = await setup();
    const { id } = await upload(user, page.id, Buffer.from(content), name);
    const { headers } = await user.agent.get(url(id)).expect(200);
    expect(headers['content-type']).toBe(type);
    expect(headers['content-disposition']).toMatch(/^attachment;/);
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['content-security-policy']).toContain('sandbox');
  });

  it("nomdagi belgilar sarlavhani buzmaydi, yuklab olish so'ralsa ilova bo'ladi", async () => {
    const { user, page } = await setup();
    const { id } = await upload(user, page.id, PNG, 'a"; x=\r\nSet-Cookie: b.png');
    const { headers } = await user.agent.get(`${url(id)}?download=1`).expect(200);
    expect(headers['content-disposition']).toMatch(
      /^attachment; filename="a_; x= Set-Cookie: b.png"/,
    );
    expect(headers['set-cookie']).toBeUndefined();
  });
});

describe('huquqlar', () => {
  it("fayl sahifasining huquqi bilan ko'rinadi va qo'shiladi", async () => {
    const { user: owner, page } = await setup();
    const [viewer, editor, stranger] = await Promise.all([signUp(t), signUp(t), signUp(t)]);
    const share = (email: string, level: string) =>
      owner.call('post', `/pages/${page.id}/share`, { emails: [email], level });
    await share(viewer.email, 'view');
    await share(editor.email, 'content');
    const { id } = await upload(owner, page.id);
    const anonymous = browser(t);

    await viewer.agent.get(url(id)).expect(200);
    await stranger.agent.get(url(id)).expect(404);
    await anonymous.get(url(id)).expect(401);
    await startUpload(viewer, page.id, { size: 10 }, 403);
    await startUpload(stranger, page.id, { size: 10 }, 404);
    await upload(editor, page.id);

    // Birovning yuklashiga aralashib bo'lmaydi
    const started = await startUpload(owner, page.id, { size: 10 });
    expect((await putChunk(editor, started, 0, Buffer.alloc(10))).status).toBe(404);

    await owner.call('patch', `/pages/${page.id}/share`, { web: true });
    await anonymous.get(url(id)).expect(200);
    await stranger.agent.get(url(id)).expect(200);
    await owner.call('post', `/pages/${page.id}/trash`);
    await anonymous.get(url(id)).expect(401);
    await owner.agent.get(url(id)).expect(200);
  });

  it('rasm manzilidagi hisob faqat shu brauzernikidan tanlanadi', async () => {
    const { user, page } = await setup();
    const other = await signUp(t);
    const { id } = await upload(user, page.id);
    await user.agent.get(`${url(id)}?user=${user.id}`).expect(200);
    await other.agent.get(`${url(id)}?user=${user.id}`).expect(404);
    await user.agent.get(`${url(id)}?user=${other.id}`).expect(200);
  });

  it("sahifa butunlay o'chsa fayllari ham o'chadi", async () => {
    const { user, page } = await setup();
    const { id } = await upload(user, page.id);
    await user.call('post', `/pages/${page.id}/trash`);
    await user.call('delete', `/pages/${page.id}`);
    await user.agent.get(url(id)).expect(404);
    const chunks = await db().select().from(fileChunks).where(eq(fileChunks.fileId, id));
    expect(chunks).toHaveLength(0);
  });
});

describe('muqova va ikonka', () => {
  it("rang, havola yoki shu sahifaning rasmi bo'ladi", async () => {
    const { user, page } = await setup();
    const other = await user.createPage('Boshqa');
    const image = await upload(user, page.id);
    const text = await upload(user, page.id, Buffer.from('salom'), 'a.txt');
    const foreign = await upload(user, other.id);
    const patch = (body: object, status = 200) =>
      user.call<PageDto>('patch', `/pages/${page.id}`, body, status);

    const look = { cover: image.id, coverPosition: 20, icon: image.id };
    expect(await patch(look)).toMatchObject(look);
    expect(await user.call('get', `/pages/${page.id}`)).toMatchObject(look);
    await patch({ cover: 'color:blue' });
    await patch({ cover: 'https://example.com/a.png' });
    expect(await patch({ cover: null, icon: '🌍' })).toMatchObject({ cover: null, icon: '🌍' });
    for (const cover of [foreign.id, text.id, randomUUID()]) await patch({ cover }, 400);
    for (const cover of ['color:nope', 'javascript:alert(1)', 'salom']) await patch({ cover }, 422);
    await patch({ icon: foreign.id }, 400);
    await patch({ icon: 'salom' }, 422);
    await patch({ coverPosition: 101 }, 422);
  });
});

describe('Files ustuni', () => {
  it("faqat qatorning o'z fayllari yoziladi, ma'lumoti jadval bilan keladi", async () => {
    const { user, page } = await setup();
    await user.call('patch', `/pages/${page.id}`, { kind: 'database' });
    const path = `/databases/${page.id}`;
    const { properties } = await user.call<{ properties: { id: string }[] }>(
      'post',
      `${path}/properties`,
      { type: 'files' },
    );
    const propertyId = properties[0]!.id;
    const [row, other] = [
      await user.call<PageDto>('post', `${path}/rows`, {}),
      await user.call<PageDto>('post', `${path}/rows`, {}),
    ];
    const file = await upload(user, row.id, PNG, 'chek.png');
    const unused = await upload(user, row.id);
    const set = (rowId: string, value: string[] | null, status = 200) =>
      user.call('put', `/pages/${rowId}/value`, { propertyId, value }, status);
    await set(row.id, [file.id]);
    await set(other.id, [file.id], 404);
    await set(row.id, [file.id, randomUUID()], 404);
    const read = () => user.call<{ files: Record<string, FileDto> }>('get', path);
    expect((await read()).files).toEqual({ [file.id]: file });
    expect((await read()).files[unused.id]).toBeUndefined();
    await set(row.id, null);
    expect((await read()).files).toEqual({});
  });

  it("begona saytdan tanasiz so'rov ham qabul qilinmaydi", async () => {
    const user = await signUp(t);
    const page = await user.createPage('Reja');
    const trash = (origin: string) =>
      user.agent.post(`/api/v1/pages/${page.id}/trash`).set('Origin', origin);
    expect((await trash('http://localhost:9917')).status).toBe(403);
    expect((await trash('null')).status).toBe(403);
    expect((await trash('http://localhost:3000')).status).toBe(200);
  });
});
