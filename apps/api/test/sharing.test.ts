import type {
  DatabaseDto,
  DatabaseSchemaDto,
  MembersDto,
  PageDto,
  ShareDto,
  SharePageResultDto,
  WorkspaceDto,
} from '@nova/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { browser, newEmail, signUp, startApp, type TestApp } from './helpers.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(() => t.app.close());

type Client = Awaited<ReturnType<typeof signUp>>;

async function setup() {
  const [owner, member, guest] = await Promise.all([signUp(t), signUp(t), signUp(t)]);
  const base = `/workspaces/${owner.workspace.id}`;
  await owner.call('post', `${base}/invites`, { emails: [member.email], role: 'member' });
  const ids = async (client: Client) =>
    (await client.call<PageDto[]>('get', `${base}/pages`)).map((p) => p.id);
  return {
    owner,
    member,
    guest,
    base,
    ids,
    share: (id: string, emails: string[], level = 'view', by: Client = owner, status?: number) =>
      by.call<SharePageResultDto>('post', `/pages/${id}/share`, { emails, level }, status),
    configure: (id: string, body: object, by: Client = owner, status?: number) =>
      by.call<ShareDto>('patch', `/pages/${id}/share`, body, status),
    person: (
      id: string,
      email: string,
      level: string | null,
      by: Client = owner,
      status?: number,
    ) => by.call<ShareDto>('put', `/pages/${id}/share/people`, { email, level }, status),
    people: async () => (await owner.call<MembersDto>('get', `${base}/members`)).members,
  };
}

describe('sahifani ulashish', () => {
  it("mehmon faqat o'ziga ochilgan sahifa va uning ichini ko'radi", async () => {
    const { owner, guest, base, share, ids } = await setup();
    const parent = await owner.createPage('Ota');
    const page = await owner.createPage('Ulashilgan', parent.id);
    const child = await owner.createPage('Ichki', page.id);
    const other = await owner.createPage('Boshqa');
    await guest.call('get', `/pages/${page.id}`, undefined, 404);

    const { emailed } = await share(page.id, [guest.email.toUpperCase()]);
    expect(emailed).toBe(true);
    const letter = t.mailer.messages.findLast((m) => m.to === guest.email);
    expect(letter?.text).toContain(`/w/${owner.workspace.id}/p/${page.id}`);
    expect(letter?.text).toContain('You can read it.');

    const list = await guest.call<PageDto[]>('get', `${base}/pages`);
    expect(list.map((p) => [p.id, p.parentId, p.access, p.section])).toEqual(
      expect.arrayContaining([
        [page.id, null, 'view', 'shared'],
        [child.id, page.id, 'view', 'shared'],
      ]),
    );
    expect(await ids(guest)).toHaveLength(2);
    for (const id of [parent.id, other.id]) {
      await guest.call('get', `/pages/${id}`, undefined, 404);
      await guest.call('get', `/pages/${id}/content`, undefined, 404);
    }
    const spaces = await guest.call<WorkspaceDto[]>('get', '/workspaces');
    expect(spaces.find((w) => w.id === owner.workspace.id)).toMatchObject({
      role: 'guest',
      memberCount: 2,
    });
    const { people } = await guest.call<ShareDto>('get', `/pages/${child.id}/share`);
    expect(people[0]?.source).toEqual({ title: 'Ulashilgan' });
  });

  it("mehmon workspace'ning o'ziga oid hech narsa qila olmaydi", async () => {
    const { owner, guest, base, share } = await setup();
    const page = await owner.createPage('A');
    await share(page.id, [guest.email], 'full');
    await guest.call('get', `${base}/members`, undefined, 403);
    await guest.call('post', `${base}/pages`, { title: 'X' }, 403);
    await guest.call('post', `${base}/invites`, { emails: [newEmail()], role: 'owner' }, 403);
    await guest.call('patch', base, { name: 'X' }, 403);
    await guest.call('put', `${base}/invite-link`, { enabled: true }, 403);
    await guest.call('post', `/pages/${page.id}/move`, { parentId: null, afterId: null }, 403);
    await share(page.id, [newEmail()], 'view', guest, 403);
    await guest.call('post', `${base}/pages`, { title: 'Ichida', parentId: page.id }, 201);
  });

  it('har bir daraja faqat o`z ishini qiladi', async () => {
    const { owner, guest, base, share, person } = await setup();
    const page = await owner.createPage('A');
    await share(page.id, [guest.email], 'view');
    const attempts = async (expected: number[]) => {
      const { version } = await owner.call<{ version: number }>('get', `/pages/${page.id}/content`);
      const blocks = [{ id: String(version), type: 'paragraph' }];
      const requests: ['patch' | 'put' | 'post', string, object][] = [
        ['patch', `/pages/${page.id}`, { title: 'B' }],
        ['put', `/pages/${page.id}/content`, { blocks, version }],
        ['post', `${base}/pages`, { parentId: page.id }],
        ['patch', `/pages/${page.id}/share`, { web: false }],
        ['post', `/pages/${page.id}/trash`, {}],
      ];
      const statuses = [];
      for (const [method, path, body] of requests) {
        statuses.push((await guest.agent[method](`/api/v1${path}`).send(body)).status);
      }
      expect(statuses).toEqual(expected);
    };
    await attempts([403, 403, 403, 403, 403]);
    await person(page.id, guest.email, 'content');
    await attempts([200, 200, 201, 403, 403]);
    await person(page.id, guest.email, 'edit');
    await attempts([200, 200, 201, 403, 200]);
    await guest.call('delete', `/pages/${page.id}`, undefined, 403);
    await guest.call('post', `/pages/${page.id}/restore`);
    await person(page.id, guest.email, 'full');
    await attempts([200, 200, 201, 200, 200]);
  });

  it("'content' jadval qatorini to'ldiradi, tuzilishiga tegmaydi", async () => {
    const { owner, guest, base, share } = await setup();
    const db = await owner.call<PageDto>('post', `${base}/pages`, { title: 'D', kind: 'database' });
    const { properties } = await owner.call<DatabaseSchemaDto>(
      'post',
      `/databases/${db.id}/properties`,
      { type: 'text' },
    );
    await share(db.id, [guest.email], 'content');
    const row = await guest.call<PageDto>('post', `/databases/${db.id}/rows`, { atStart: true });
    const value = { propertyId: properties[0]!.id, value: 'x' };
    await guest.call('put', `/pages/${row.id}/value`, value, 200);
    const path = `/databases/${db.id}`;
    await guest.call('patch', `/pages/${db.id}`, { title: 'X' }, 403);
    await guest.call('patch', `${path}/view`, { name: 'X' }, 403);
    await guest.call('post', `${path}/properties`, { type: 'text' }, 403);
    await guest.call('delete', `${path}/properties/${properties[0]!.id}`, undefined, 403);
  });
});

describe('yopiq sahifalar', () => {
  it("yopiq qatorning qiymati jadval javobida ham ko'rinmaydi", async () => {
    const { owner, member, base, configure } = await setup();
    const db = await owner.call<PageDto>('post', `${base}/pages`, { kind: 'database' });
    const path = `/databases/${db.id}`;
    const { properties } = await owner.call<DatabaseSchemaDto>('post', `${path}/properties`, {
      type: 'text',
    });
    const values = { [properties[0]!.id]: 'sir' };
    const open = await owner.call<PageDto>('post', `${path}/rows`, { values });
    const secret = await owner.call<PageDto>('post', `${path}/rows`, { values });
    await configure(secret.id, { workspace: 'none' });
    const seen = await member.call<DatabaseDto>('get', path);
    expect(Object.keys(seen.values)).toEqual([open.id]);
    expect(Object.keys((await owner.call<DatabaseDto>('get', path)).values)).toHaveLength(2);
  });

  it("shaxsiy sahifani boshqa a'zo ham, egasi ham ko'rmaydi", async () => {
    const { owner, member, base, ids, person } = await setup();
    const mine = await member.call<PageDto>('post', `${base}/pages`, { isPrivate: true });
    const child = await member.createInside(mine.id, base);
    expect([mine.section, mine.access]).toEqual(['private', 'full']);
    expect(await ids(owner)).toEqual([]);
    await owner.call('get', `/pages/${child.id}`, undefined, 404);
    await member.call('post', `/pages/${mine.id}/trash`);
    expect(await owner.call('get', `${base}/trash`)).toEqual([]);
    await member.call('post', `/pages/${mine.id}/restore`);
    await person(mine.id, member.email, 'view', member, 400); // boshqaruvchisiz qolmaydi
    await person(mine.id, member.email, null, member, 400);
  });

  it("yopilganda ro'yxatdagilar qoladi, qolganlar yo'qotadi; qaytarilganda meros tiklanadi", async () => {
    const { owner, member, guest, share, configure, ids } = await setup();
    const parent = await owner.createPage('Ota');
    const child = await owner.createPage('Bola', parent.id);
    await share(parent.id, [guest.email], 'edit');
    const closed = await configure(child.id, { workspace: 'none' });
    expect(closed.isOverridden).toBe(true);
    expect(closed.people.map((p) => [p.email, p.level]).sort()).toEqual(
      [
        [guest.email, 'edit'],
        [owner.email, 'full'],
      ].sort(),
    );
    expect(await ids(member)).toEqual([parent.id]);
    await guest.call('get', `/pages/${child.id}`);
    await configure(child.id, { workspace: null });
    expect(await ids(member)).toHaveLength(2);
    await configure(parent.id, { workspace: null }, owner, 400);
  });

  it("yopiq joydan ildizga chiqqan sahifa workspace'ga ochilib ketmaydi", async () => {
    const { owner, member, base, ids } = await setup();
    const box = await member.call<PageDto>('post', `${base}/pages`, { isPrivate: true });
    const [moved, orphan, restored] = [
      await member.createInside(box.id, base),
      await member.createInside(box.id, base),
      await member.createInside(box.id, base),
    ];
    await member.call('post', `/pages/${moved.id}/move`, { parentId: null, afterId: null });
    await member.call('post', `/pages/${orphan.id}/trash`);
    await member.call('post', `/pages/${restored.id}/trash`);
    await member.call('post', `/pages/${box.id}/trash`);
    await member.call('post', `/pages/${restored.id}/restore`);
    await member.call('delete', `/pages/${box.id}`);
    await member.call('post', `/pages/${orphan.id}/restore`);
    expect((await ids(member)).sort()).toEqual([moved.id, orphan.id, restored.id].sort());
    expect(await ids(owner)).toEqual([]);
  });

  it('ildizga chiqib, keyin yopiq sahifaga kirgan sahifa ham yopiladi', async () => {
    const { owner, member, base, ids } = await setup();
    const open = await owner.createPage('Ochiq');
    const page = await owner.createPage('Yuradi', open.id);
    const box = await owner.call<PageDto>('post', `${base}/pages`, { isPrivate: true });
    await owner.call('post', `/pages/${page.id}/move`, { parentId: null, afterId: null });
    await owner.call('post', `/pages/${page.id}/move`, { parentId: box.id, afterId: null });
    expect(await ids(member)).toEqual([open.id]);
  });

  it("a'zo chiqarilsa huquqlari ketadi, yolg'iz boshqargan sahifasi egasiga o'tadi", async () => {
    const { owner, member, base, ids, people } = await setup();
    const mine = await member.call<PageDto>('post', `${base}/pages`, { isPrivate: true });
    const { id } = (await people()).find((m) => m.email === member.email)!;
    await owner.call('delete', `${base}/members/${id}`);
    await member.call('get', `/pages/${mine.id}`, undefined, 404);
    expect(await ids(owner)).toEqual([mine.id]);
    await owner.call('post', `${base}/invites`, { emails: [member.email], role: 'member' });
    await member.call('get', `/pages/${mine.id}`, undefined, 404); // eski huquq qaytmaydi
  });
});

describe('mehmon a`zoligi', () => {
  it("hisobi yo'q odam kirgach ko'radi; oxirgi sahifa yopilsa ro'yxatdan chiqadi", async () => {
    const { owner, share, person, people, base } = await setup();
    const page = await owner.createPage('A');
    const email = newEmail();
    const { share: pending } = await share(page.id, [email], 'edit');
    expect(pending.people[0]).toMatchObject({ email, role: 'pending', name: null });
    const late = await signUp(t, undefined, { email });
    await late.call('get', `/pages/${page.id}`);
    expect((await people()).find((m) => m.email === email)?.role).toBe('guest');
    await person(page.id, email, null);
    expect((await people()).some((m) => m.email === email)).toBe(false);
    await late.call('get', `${base}/pages`, undefined, 404);
  });

  it("mehmon a'zoga aylanadi, a'zo esa ulashishdan keyin mehmonga tushmaydi", async () => {
    const { owner, member, guest, share, person, people, base } = await setup();
    const page = await owner.createPage('A');
    await share(page.id, [guest.email, member.email]);
    const roles = async () =>
      Object.fromEntries((await people()).map((m) => [m.email, m.role] as const));
    expect(await roles()).toMatchObject({ [guest.email]: 'guest', [member.email]: 'member' });
    await person(page.id, member.email, null);
    expect((await roles())[member.email]).toBe('member');
    await owner.call('post', `${base}/invites`, { emails: [guest.email], role: 'member' });
    expect((await roles())[guest.email]).toBe('member');
    await owner.call('get', `/pages/${page.id}`);
  });
});

describe("a'zoning alohida huquqi", () => {
  it("a'zoga 'view' berilsa u faqat o'qiydi, boshqa sahifalar ochiq qoladi", async () => {
    const { owner, member, share, person } = await setup();
    const page = await owner.createPage('P');
    const child = await owner.createPage('C', page.id);
    const other = await owner.createPage('Boshqa');
    const levels = async () =>
      Promise.all(
        [page, child, other].map(
          async ({ id }) => (await member.call<PageDto>('get', `/pages/${id}`)).access,
        ),
      );
    await share(page.id, [member.email], 'view');
    expect(await levels()).toEqual(['view', 'view', 'full']);
    await member.call('patch', `/pages/${page.id}`, { title: 'X' }, 403);
    const body = { blocks: [], version: 0 };
    await member.call('put', `/pages/${child.id}/content`, body, 403);
    await member.call('post', `/pages/${page.id}/trash`, undefined, 403);
    await person(page.id, member.email, 'full', member, 403);
    // Ko'chirish cheklovni bekor qilmaydi
    const move = { parentId: other.id, afterId: null };
    await owner.call('post', `/pages/${page.id}/move`, move);
    expect(await levels()).toEqual(['view', 'view', 'full']);
    await person(page.id, member.email, null);
    expect(await levels()).toEqual(['full', 'full', 'full']);
  });

  it("a'zo mehmonga o'tsa faqat ulashilgan sahifalari qoladi, shaxsiysi egasiz qolmaydi", async () => {
    const { owner, member, base, ids, share, people } = await setup();
    const shared = await owner.createPage('Ulashilgan');
    const other = await owner.createPage('Boshqa');
    const mine = await member.call<PageDto>('post', `${base}/pages`, { isPrivate: true });
    await share(shared.id, [member.email], 'view');
    const idOf = async (email: string) => (await people()).find((m) => m.email === email)!.id;
    const path = `${base}/members/${await idOf(member.email)}`;
    await member.call('patch', path, { role: 'guest' }, 403);
    await owner.call('patch', path, { role: 'guest' });
    expect((await ids(member)).sort()).toEqual([shared.id, mine.id].sort());
    await member.call('get', `/pages/${other.id}`, undefined, 404);
    await member.call('get', `${base}/members`, undefined, 403);
    expect(await ids(owner)).toContain(mine.id);
    await owner.call('patch', path, { role: 'member' });
    expect(await ids(member)).toHaveLength(3);
    const ownPath = `${base}/members/${await idOf(owner.email)}`;
    await owner.call('patch', ownPath, { role: 'guest' }, 400); // oxirgi egasi
  });

  it("yagona boshqaruvchi o'zini pasaytira olmaydi", async () => {
    const solo = await signUp(t);
    const page = await solo.createPage('P');
    const body = { emails: [solo.email], level: 'view' };
    await solo.call('post', `/pages/${page.id}/share`, body, 400);
  });
});

describe('havola orqali ochiq sahifa', () => {
  it("kirmagan odam o'qiydi, ro'yxatda va o'zgartirishda esa yo'q", async () => {
    const { owner, guest, base, configure } = await setup();
    const page = await owner.createPage('Ochiq');
    const child = await owner.createPage('Ichki', page.id);
    const secret = await owner.createPage('Yopiq', page.id);
    await configure(secret.id, { workspace: 'none' });
    const anonymous = browser(t);
    const status = async (path: string) => (await anonymous.get(`/api/v1${path}`)).status;
    expect(await status(`/pages/${page.id}`)).toBe(401);
    await configure(page.id, { web: true });
    for (const id of [page.id, child.id]) {
      expect(await status(`/pages/${id}`)).toBe(200);
      expect(await status(`/pages/${id}/content`)).toBe(200);
    }
    const listed = await owner.call<PageDto[]>('get', `${base}/pages`);
    const open = listed.filter((p) => p.isPublic).map((p) => p.id);
    expect(open.sort()).toEqual([page.id, child.id].sort());
    expect(await status(`/pages/${secret.id}`)).toBe(401);
    expect(await status(`/pages/${page.id}/share`)).toBe(401);
    expect(await status(`${base}/pages`)).toBe(401);
    const res = await anonymous.get(`/api/v1/pages/${child.id}/surroundings`).expect(200);
    const seen = res.body.data as PageDto[];
    expect(seen.map((p) => p.id).sort()).toEqual([page.id, child.id].sort());
    expect(seen.every((p) => p.access === 'view')).toBe(true);
    await anonymous.patch(`/api/v1/pages/${page.id}`).send({ title: 'X' }).expect(401);

    await guest.call('get', `/pages/${page.id}`);
    await guest.call('get', `/pages/${page.id}/share`, undefined, 403);
    await guest.call('patch', `/pages/${page.id}`, { title: 'X' }, 403);
    await guest.call('get', `${base}/pages`, undefined, 404);

    await configure(child.id, { web: false }, owner, 400); // otasi ochiq
    await configure(child.id, { workspace: 'none', web: false });
    expect(await status(`/pages/${child.id}`)).toBe(401);
    await configure(child.id, { workspace: null });
    expect(await status(`/pages/${child.id}`)).toBe(200);
    await owner.call('post', `/pages/${page.id}/trash`);
    expect(await status(`/pages/${page.id}`)).toBe(401);
    await owner.call('post', `/pages/${page.id}/restore`);
    await configure(page.id, { web: false });
    expect(await status(`/pages/${child.id}`)).toBe(401);
  });
});

describe('huquq oshib ketmaydi va sahifa egasiz qolmaydi', () => {
  const move = (by: Client, id: string, parentId: string | null, status?: number) =>
    by.call<PageDto>('post', `/pages/${id}/move`, { parentId, afterId: null }, status);
  const access = async (by: Client, id: string) => {
    const res = await by.agent.get(`/api/v1/pages/${id}`);
    return res.status === 200 ? (res.body.data as PageDto).access : null;
  };
  const makePrivate = (by: Client, base: string) =>
    by.call<PageDto>('post', `${base}/pages`, { isPrivate: true });

  it("tahrirlovchi sahifani o'z joyiga ko'chirib to'liq huquq olmaydi", async () => {
    const { owner, member, base, configure } = await setup();
    const page = await owner.createPage('P');
    const child = await owner.createPage('C', page.id);
    await configure(page.id, { workspace: 'none' });
    await configure(page.id, { workspace: 'edit' });
    const box = await makePrivate(member, base);
    await move(member, child.id, box.id, 403);
    expect(await access(member, child.id)).toBe('edit');
  });

  it('otasi yopilganda ichida boshqaruvchisiz sahifa qolmaydi', async () => {
    const { owner, member, share, configure } = await setup();
    const parent = await owner.createPage('P');
    const child = await owner.createPage('C', parent.id);
    await share(child.id, [member.email], 'view');
    await configure(parent.id, { workspace: 'none' }, member);
    expect(await access(member, child.id)).toBe('full');
    expect(await access(owner, child.id)).toBeNull();
  });

  it("ketgan a'zo meros sahifani boshqargan bo'lsa ham u egasiga o'tadi", async () => {
    const { owner, member, guest, base, share, person, people } = await setup();
    await owner.call('post', `${base}/invites`, { emails: [guest.email], role: 'member' });
    const box = await makePrivate(member, base);
    const child = await member.createInside(box.id, base);
    await share(child.id, [guest.email], 'full', member);
    await person(child.id, member.email, 'view', guest);
    const { id } = (await people()).find((m) => m.email === guest.email)!;
    await guest.call('delete', `${base}/members/${id}`);
    expect(await access(owner, child.id)).toBe('full');
    expect(await access(member, child.id)).toBe('view');
    expect(await access(owner, box.id)).toBeNull();
  });

  it("mehmon oddiy sahifani butun workspace'dan yopib qo'yolmaydi", async () => {
    const { owner, guest, share, configure } = await setup();
    const page = await owner.createPage('P');
    await share(page.id, [guest.email], 'full');
    await configure(page.id, { workspace: 'none' }, guest, 400);
    expect(await access(owner, page.id)).toBe('full');
  });

  it('otadan olib tashlangan odam va yopilgan havola bolada qolib ketmaydi', async () => {
    const { owner, guest, share, configure, person, people } = await setup();
    const page = await owner.createPage('P');
    const child = await owner.createPage('C', page.id);
    await share(page.id, [guest.email], 'edit');
    await configure(page.id, { web: true });
    await configure(child.id, { workspace: 'none' });
    await configure(child.id, { workspace: null });
    await move(owner, child.id, null);
    await move(owner, child.id, page.id);
    await configure(page.id, { web: false });
    await person(page.id, guest.email, null);
    expect(await access(guest, child.id)).toBeNull();
    expect((await people()).some((m) => m.email === guest.email)).toBe(false);
    await browser(t).get(`/api/v1/pages/${child.id}`).expect(401);
  });

  it("o'chirayotgan odam ko'rmaydigan sahifa yo'qolmaydi", async () => {
    const { owner, member, base, configure, ids } = await setup();
    const page = await owner.createPage('P');
    const secret = await owner.createPage('S', page.id);
    const inner = await owner.createPage('I', secret.id);
    await configure(secret.id, { workspace: 'none' });
    await member.call('post', `/pages/${page.id}/trash`);
    expect((await ids(owner)).sort()).toEqual([secret.id, inner.id].sort());
    expect(await ids(member)).toEqual([]);

    // Hammasi egasining qo'lida o'chirilgan, butunlay o'chirayotgan esa boshqa odam
    const second = await owner.createPage('P2');
    const hidden = await owner.createPage('S2', second.id);
    await configure(hidden.id, { workspace: 'none' });
    await owner.call('post', `/pages/${second.id}/trash`);
    await member.call('delete', `/pages/${second.id}`);
    const trash = await owner.call<PageDto[]>('get', `${base}/trash`);
    expect(trash.map((p) => p.id)).toContain(hidden.id);
    await owner.call('post', `/pages/${hidden.id}/restore`);
    expect(await access(member, hidden.id)).toBeNull();
  });

  it('bekor qilingan taklif egasiga ortiqcha huquq bermaydi', async () => {
    const { owner, member, base, share, configure } = await setup();
    const box = await makePrivate(member, base);
    const child = await member.createInside(box.id, base);
    await configure(child.id, { workspace: 'view' }, member);
    await share(child.id, [newEmail()], 'full', member);
    const { invites } = await owner.call<MembersDto>('get', `${base}/members`);
    await owner.call('delete', `${base}/invites/${invites[0]!.id}`);
    expect(await access(owner, child.id)).toBe('view');
  });

  it("a'zolikka olish va oxirgi sahifani yopish to'qnashsa odam a'zo bo'lib qoladi", async () => {
    const { owner, guest, base, share, person, people } = await setup();
    const page = await owner.createPage('P');
    for (let i = 0; i < 6; i++) {
      await share(page.id, [guest.email]);
      await Promise.all([
        person(page.id, guest.email, null),
        owner.call('post', `${base}/invites`, { emails: [guest.email], role: 'member' }),
      ]);
      const found = (await people()).find((m) => m.email === guest.email);
      expect(found?.role).toBe('member');
      await owner.call('delete', `${base}/members/${found!.id}`);
    }
  });

  it("yopiq ota va yo'q sahifa haqida ma'lumot sizmaydi", async () => {
    const { owner, member, guest, base, share, people } = await setup();
    const box = await makePrivate(owner, base);
    const child = await owner.createInside(box.id, base);
    await share(box.id, [member.email]);
    await share(child.id, [guest.email]);
    const seen = await guest.call<ShareDto>('get', `/pages/${child.id}/share`);
    expect(seen.people.map((p) => p.email)).toEqual([guest.email]);
    expect(JSON.stringify(seen)).not.toContain(box.id);
    await owner.call('post', `/pages/${box.id}/trash`);
    const trashed = await guest.call<PageDto>('get', `/pages/${child.id}`);
    expect([trashed.parentId, trashed.trashedRootId]).toEqual([null, null]);
    const anonymous = browser(t);
    await anonymous.get(`/api/v1/pages/${child.id}`).expect(401);
    await anonymous.get(`/api/v1/pages/${crypto.randomUUID()}`).expect(401);
    // Sahifasi butunlay o'chgan mehmon ham ro'yxatda qolmaydi
    await owner.call('delete', `/pages/${box.id}`);
    expect((await people()).some((m) => m.email === guest.email)).toBe(false);
  });
});
