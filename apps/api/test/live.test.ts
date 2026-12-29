import { type AddressInfo, connect } from 'node:net';
import type { DatabaseDto, PageDto } from '@nova/shared';
import { CONTENT_FRAGMENT, LIVE_SIGNED_OUT, MAX_DOCUMENT_BYTES } from '@nova/shared';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { PageContentRepository } from '../src/modules/page/domain/page-content.repository.js';
import { Database } from '../src/shared/infrastructure/database/database.js';
import { pageContents } from '../src/shared/infrastructure/database/schema.js';
import { signUp, startApp, type TestApp } from './helpers.js';
import { LiveClient, type LivePage } from './live-client.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(() => t.app.close());
afterEach(() => vi.restoreAllMocks());

type User = Awaited<ReturnType<typeof signUp>>;
const share = (owner: User, pageId: string, guest: User, level: string) =>
  owner.call('post', `/pages/${pageId}/share`, { emails: [guest.email], level });
const setLevel = (owner: User, pageId: string, guest: User, level: string | null) =>
  owner.call('put', `/pages/${pageId}/share/people`, { email: guest.email, level });

async function openPage(user: User, pageId: string, app = t): Promise<LivePage> {
  return (await LiveClient.open(app, { user })).join(pageId);
}

/** Egasi va mehmon bitta sahifada. */
async function together(level = 'edit') {
  const [owner, guest] = await Promise.all([signUp(t), signUp(t)]);
  const page = await owner.createPage('A');
  await share(owner, page.id, guest, level);
  const [mine, theirs] = await Promise.all([openPage(owner, page.id), openPage(guest, page.id)]);
  return { owner, guest, page, mine, theirs };
}

const settles = (check: () => void | Promise<void>) =>
  vi.waitFor(check, { timeout: 4_000, interval: 20 });

describe('birga tahrirlash', () => {
  it("bir vaqtda yozilgan ikki matn ham qoladi, bazaga tushadi va qayta ochilganda o'qiladi", async () => {
    const { owner, page, mine, theirs } = await together();
    mine.type('birinchi');
    theirs.type('ikkinchi');
    await settles(() => {
      expect(mine.text()).toBe(theirs.text());
      expect(mine.text()).toContain('birinchi');
      expect(mine.text()).toContain('ikkinchi');
    });
    await Promise.all([mine.saved(), theirs.saved()]);
    mine.client.close();
    theirs.client.close();
    expect((await openPage(owner, page.id)).text()).toBe(mine.text());
  });

  it('uzilib qolgan oyna qaytganda ikkala tomonning tahrirlari birlashadi', async () => {
    const { guest, page, mine, theirs } = await together();
    theirs.client.close();
    theirs.type('uzilganda');
    mine.type('ulangan');
    await mine.saved();
    const back = await openPage(guest, page.id);
    back.sendUpdate(Y.encodeStateAsUpdate(theirs.doc));
    await settles(() => expect(mine.text()).toMatch(/(?=.*uzilganda)(?=.*ulangan)/));
  });

  it("eski formatdagi matn o'zgarmay ochiladi va qayta o'girilsa ham ikkilanmaydi", async () => {
    const user = await signUp(t);
    const page = await user.createPage('A');
    const legacyBlocks = [
      { id: '1', type: 'paragraph', content: "eski matn o'zbekcha", children: [] },
    ];
    const db = t.app.get(Database).client;
    await db.insert(pageContents).values({ pageId: page.id, legacyBlocks, version: 4 });
    const first = await openPage(user, page.id);
    expect(first.text()).toBe("eski matn o'zbekcha");
    first.client.close();
    const second = await openPage(user, page.id);
    second.sendUpdate(Y.encodeStateAsUpdate(first.doc));
    second.type('!');
    await second.saved();
    expect((await openPage(user, page.id)).text()).toBe("eski matn o'zbekcha!");
    const [row] = await db.select().from(pageContents).where(eq(pageContents.pageId, page.id));
    expect(row).toMatchObject({ version: 5, legacyBlocks });
  });

  it("ikki server bir sahifani yozsa, birortasining matni yo'qolmaydi", async () => {
    const { owner, guest, page, mine } = await together();
    const other = await startApp();
    try {
      const elsewhere = await openPage(guest, page.id, other);
      mine.type('birinchi');
      await mine.saved();
      elsewhere.type('ikkinchi');
      await elsewhere.saved();
      await settles(() => expect(elsewhere.text()).toMatch(/(?=.*birinchi)(?=.*ikkinchi)/));
    } finally {
      await other.app.close();
    }
    mine.client.close();
    await settles(async () => {
      const opened = await openPage(owner, page.id);
      opened.client.close();
      expect(opened.text()).toContain('birinchi');
    });
  });

  it('baza yozmasa tasdiq kelmaydi, tuzalgach matn baribir yoziladi', async () => {
    const { mine } = await together();
    const contents = t.app.get(PageContentRepository, { strict: false });
    const save = vi.spyOn(contents, 'save').mockRejectedValueOnce(new Error('baza yiqildi'));
    mine.type('muhim');
    await settles(() => expect(save).toHaveBeenCalledTimes(1));
    expect(mine.client.of('saved')).toEqual([]);
    await mine.saved();
    expect(save).toHaveBeenCalledTimes(2);
  });

  it("server to'xtayotganda yozilmagan tahrirni bazaga yozib ketadi", async () => {
    const user = await signUp(t);
    const page = await user.createPage('A');
    const other = await startApp();
    const opened = await openPage(user, page.id, other);
    opened.type('oxirgi harf');
    await openPage(user, page.id, other).then((p) => expect(p.text()).toBe('oxirgi harf'));
    await other.app.close();
    expect((await openPage(user, page.id)).text()).toBe('oxirgi harf');
  });

  it('juda katta tahrir rad etiladi, mayda tahrirlar esa davom etadi', async () => {
    const user = await signUp(t);
    const page = await user.createPage('A');
    const opened = await openPage(user, page.id);
    const { doc } = opened;
    opened.type('kichik');
    await opened.saved();
    opened.type('x'.repeat(MAX_DOCUMENT_BYTES));
    await opened.client.expect('refused');
    doc.destroy();
    const again = await openPage(user, page.id);
    expect(again.text()).toBe('kichik');
    again.type('!');
    await again.saved();
  });

  it("boshqa odam o'chirgan sahifaning matni ham qolmaydi, oyna xabar oladi", async () => {
    const { owner, page, theirs } = await together();
    await owner.call('post', `/pages/${page.id}/trash`);
    await theirs.client.expect('mode', (m) => m.mode === 'frozen');
    theirs.type('kech');
    await theirs.client.expect('refused');
    await owner.call('post', `/pages/${page.id}/restore`);
    await theirs.client.expect('mode', (m) => m.mode === 'edit');
    await owner.call('post', `/pages/${page.id}/trash`);
    await owner.call('delete', `/pages/${page.id}`);
    await theirs.client.expect('gone');
  });
});

describe('buzuq ulanish serverni yiqitmaydi', () => {
  it('buzuq manzil rad etiladi, jarayon ishlashda davom etadi', async () => {
    const { port } = t.app.getHttpServer().address() as AddressInfo;
    const answer = await new Promise<string>((resolve, reject) => {
      const socket = connect(port, '127.0.0.1', () =>
        socket.write(
          'GET // HTTP/1.1\r\nHost: a\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n',
        ),
      );
      socket.once('data', (data) => resolve(String(data))).once('error', reject);
    });
    expect(answer).toContain('403');
  });

  it('juda chuqur va buzuq tahrir yozilmaydi, sahifa ishlashda davom etadi', async () => {
    const { page, mine, theirs, owner } = await together();
    const doc = new Y.Doc();
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(theirs.doc));
    const before = Y.encodeStateVector(doc);
    doc.transact(() => {
      let group = doc.getXmlFragment(CONTENT_FRAGMENT).get(0) as Y.XmlElement;
      for (let i = 0; i < 700; i++) {
        const block = new Y.XmlElement('blockContainer');
        const inner = new Y.XmlElement('blockGroup');
        block.setAttribute('id', `deep-${i}`);
        block.insert(0, [new Y.XmlElement('paragraph'), inner]);
        group.push([block]);
        group = inner;
      }
    });
    theirs.sendUpdate(Y.encodeStateAsUpdate(doc, before));
    await vi.waitFor(() => expect(theirs.client.closeCode).toBe(1011), { timeout: 4_000 });
    mine.type('davom');
    await mine.saved();
    const fresh = await openPage(owner, page.id);
    expect(fresh.text()).toBe('davom');
    expect(fresh.doc.getXmlFragment(CONTENT_FRAGMENT).toString()).not.toContain('deep-0');
  });
});

describe('jonli ulanishda huquqlar', () => {
  it("chiqib ketgan sessiya yopilish xabarini e'tiborsiz qoldirsa ham yozolmaydi", async () => {
    const { mine, theirs, guest } = await together();
    await guest.call('post', '/auth/logout');
    theirs.type('chiqqandan keyin');
    await vi.waitFor(() => expect(theirs.client.closeCode).toBe(LIVE_SIGNED_OUT), {
      timeout: 4_000,
    });
    expect(theirs.client.of('accepted')).toEqual([]);
    expect(mine.text()).toBe('');
  });

  it("ko'ruvchi o'zgarishlarni ko'radi, lekin yozolmaydi", async () => {
    const { mine, theirs } = await together('view');
    theirs.type('ruxsatsiz');
    await theirs.client.expect('refused');
    mine.type('egasi');
    await settles(() => expect(theirs.text()).toContain('egasi'));
    expect(mine.text()).toBe('egasi');
  });

  it("huquq o'zgarsa ochiq oynada darrov kuchga kiradi, olib tashlansa sahifa yopiladi", async () => {
    const { owner, guest, page, mine, theirs } = await together();
    await setLevel(owner, page.id, guest, 'view');
    await theirs.client.expect('mode', (m) => m.mode === 'view');
    theirs.type('kech');
    await theirs.client.expect('refused');
    await setLevel(owner, page.id, guest, null);
    await theirs.client.expect('gone');
    mine.type('maxfiy');
    await mine.saved();
    expect(theirs.client.of('edit')).toEqual([]);
  });

  it("begona va kirmagan odam yopiq sahifani ocholmaydi, havola yoqilsa faqat o'qiydi", async () => {
    const { owner, page, mine } = await together();
    const stranger = await LiveClient.open(t, { user: await signUp(t) });
    const visitor = await LiveClient.open(t);
    for (const client of [stranger, visitor]) {
      client.send({ type: 'join', pageId: page.id, vector: '' });
      await client.expect('gone');
    }
    await owner.call('patch', `/pages/${page.id}/share`, { web: true });
    for (const client of [stranger, visitor]) {
      const opened = await client.join(page.id);
      opened.type('begona');
      await client.expect('refused');
      // Havola bilan kirgan odam xodimlarning ismini ko'rmaydi va o'zi ham ko'rinmaydi
      expect(client.of('people')).toEqual([]);
    }
    expect(mine.people()).toHaveLength(1);
  });

  it("sahifada kimlar borligi va turgan joyi ko'rinadi; ismni server qo'yadi", async () => {
    const { guest, page, mine, theirs } = await together();
    const place = { blockId: 'first', isCursor: true };
    theirs.client.send({ type: 'place', pageId: page.id, place });
    await settles(() =>
      expect(mine.people()).toEqual([
        { id: expect.any(String), userId: guest.id, name: 'Test', place },
      ]),
    );
    theirs.client.close();
    await settles(() => expect(mine.people()).toEqual([]));
  });

  it('chiqish va boshqa qurilmalarni yopish ochiq ulanishni ham uzadi', async () => {
    const { guest, mine, theirs } = await together();
    await guest.call('post', '/auth/logout');
    await settles(() => expect(theirs.client.closeCode).toBe(LIVE_SIGNED_OUT));
    await settles(() => expect(mine.people()).toEqual([]));
    expect(mine.client.closeCode).toBeNull();
  });

  it("begona sayt, begona hisob va buzuq xabar o'tmaydi", async () => {
    const user = await signUp(t);
    await expect(
      new LiveClient(t, { user, origin: 'https://evil.example' }).connected(),
    ).rejects.toThrow('403');
    const other = await signUp(t);
    const posing = new LiveClient(t, { user });
    await posing.connected();
    posing.send({ type: 'hello', userId: other.id, workspaceId: null });
    await settles(() => expect(posing.closeCode).toBe(LIVE_SIGNED_OUT));
    for (const message of ['{', '{"type":"join"}', '{"type":"ping"}']) {
      const client = new LiveClient(t, { user });
      await client.connected();
      client.send(message);
      await settles(() => expect(client.closeCode).toBe(1008));
    }
    // Buzuq hujjat faqat o'z oynasini uzadi
    const page = await user.createPage('A');
    const [bad, good] = await Promise.all([openPage(user, page.id), openPage(user, page.id)]);
    bad.sendUpdate(new Uint8Array([9, 9, 9, 255]));
    await settles(() => expect(bad.client.closeCode).toBe(1011));
    good.type('tirik');
    await good.saved();
  });
});

describe("o'zgarishlar xabari", () => {
  const changes = (client: LiveClient) => client.of('changed').map(({ change }) => change);

  it("sahifa, jadval, huquq va a'zolar o'zgarsa shu workspace'dagilar eshitadi, begonalar yo'q", async () => {
    const { owner, guest, page, theirs } = await together();
    const watcher = await LiveClient.open(t, { user: guest, workspaceId: owner.workspace.id });
    const stranger = await LiveClient.open(t, {
      user: await signUp(t),
      workspaceId: owner.workspace.id,
    });
    await owner.call('patch', `/pages/${page.id}`, { title: 'B' });
    await settles(() => expect(changes(watcher)).toEqual([{ kind: 'pages' }]));
    const { id: databaseId } = await owner.call<PageDto>('patch', `/pages/${page.id}`, {
      kind: 'database',
    });
    await owner.call<DatabaseDto>('post', `/databases/${databaseId}/properties`, {
      name: 'N',
      type: 'text',
    });
    await settles(() => expect(changes(watcher)).toContainEqual({ kind: 'database', databaseId }));
    await owner.call('patch', `/workspaces/${owner.workspace.id}`, { name: 'Yangi' });
    await settles(() => expect(changes(watcher)).toContainEqual({ kind: 'members' }));
    expect(changes(stranger)).toEqual([]);
    // Workspace'ni ochmagan, lekin shu sahifada turgan odam ham
    expect(changes(theirs.client)).toContainEqual({ kind: 'pages' });
  });

  it("taklif qilingan odam boshqa workspace'da turganida ham eshitadi; chiqarilgani keyin eshitmaydi", async () => {
    const [owner, guest] = await Promise.all([signUp(t), signUp(t)]);
    const page = await owner.createPage('A');
    const atHome = await LiveClient.open(t, { user: guest });
    await share(owner, page.id, guest, 'view');
    await settles(() => expect(changes(atHome)).toEqual([{ kind: 'access' }]));
    const inside = await LiveClient.open(t, { user: guest, workspaceId: owner.workspace.id });
    await owner.call('delete', `/workspaces/${owner.workspace.id}/members/${guest.id}`);
    await settles(() => expect(changes(inside)).toContainEqual({ kind: 'members' }));
    await new Promise((resolve) => setTimeout(resolve, 100));
    const heard = changes(inside).length;
    await owner.createPage('B');
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(changes(inside)).toHaveLength(heard);
  });

  it("bekor bo'lgan amal xabar tarqatmaydi", async () => {
    const { owner, page, mine } = await together();
    await owner.call('post', `/pages/${page.id}/move`, { parentId: page.id, afterId: null }, 400);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(changes(mine.client)).toEqual([]);
  });
});
