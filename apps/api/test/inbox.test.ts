import type {
  DatabaseDto,
  DatabaseSchemaDto,
  NotificationDto,
  PageDto,
  PersonDto,
  PropertyType,
  PropertyValue,
} from '@nova/shared';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ReminderService } from '../src/modules/table/application/reminder.service.js';
import { browser, signUp, startApp, type TestApp } from './helpers.js';
import { LiveClient } from './live-client.js';

let app: TestApp;
beforeAll(async () => {
  app = await startApp();
});
afterAll(() => app.app.close());

type User = Awaited<ReturnType<typeof signUp>>;
const HOUR = 60 * 60_000;
const inFuture = (hours = 1) => new Date(Date.now() + hours * HOUR);
const sendDue = (now: Date) => app.app.get(ReminderService).sendDue(now);

/** Egasi va bitta a'zo; database hammaga ochiq. */
async function setup() {
  const owner = await signUp(app);
  const member = await signUp(app);
  const ws = `/workspaces/${owner.workspace.id}`;
  await owner.call('post', `${ws}/invites`, { emails: [member.email], role: 'member' });
  const { id } = await owner.createPage('Vazifalar');
  await owner.call('patch', `/pages/${id}`, { kind: 'database' });
  const path = `/databases/${id}`;
  const add = async (type: PropertyType) =>
    (await owner.call<DatabaseSchemaDto>('post', `${path}/properties`, { type })).properties.at(
      -1,
    )!;
  const inbox = (user: User, filter = 'all') =>
    user.call<NotificationDto[]>('get', `${ws}/notifications?filter=${filter}`);
  return {
    owner,
    member,
    ws,
    id,
    path,
    add,
    inbox,
    read: (user = owner) => user.call<DatabaseDto>('get', path),
    row: (body: object = {}) => owner.call<PageDto>('post', `${path}/rows`, body),
    set: (rowId: string, propertyId: string, value: PropertyValue | null, status = 200) =>
      owner.call('put', `/pages/${rowId}/value`, { propertyId, value }, status),
  };
}

const due = (at: Date, start = '2026-12-30') => ({
  start,
  end: null,
  reminder: { before: 'at_time' as const, at: at.toISOString() },
});

describe('odamlar', () => {
  it("faqat workspace'dagilar tanlanadi; ketganning ismi qoladi, lekin qayta qo'shilmaydi", async () => {
    const { owner, member, ws, add, row, set, read, path } = await setup();
    const person = await add('person');
    const stranger = await signUp(app);
    const { id } = await row();
    await set(id, person.id, [stranger.id], 400);
    await set(id, person.id, [randomUUID()], 400);
    await set(id, person.id, [member.id, owner.id]);
    await owner.call('delete', `${ws}/members/${member.id}`);
    expect((await read()).people[member.id]).toBe('Test');
    await set(id, person.id, [member.id]);
    await set(id, person.id, null);
    await set(id, person.id, [member.id], 400);
    // Filtrdagi odam ketgan bo'lsa ham yangi qator yaratiladi
    const created = await row({ values: { [person.id]: [member.id, owner.id] } });
    expect((await read()).values[created.id]).toEqual({ [person.id]: [owner.id] });
    await owner.call('get', path);
  });

  it("mehmon va havola orqali o'qiydigan odam faqat jadvaldagi ismlarni ko'radi", async () => {
    const { owner, member, id, path, add, row, set } = await setup();
    const person = await add('person');
    const { id: rowId } = await row();
    await set(rowId, person.id, [member.id]);
    await owner.call('patch', `/pages/${id}/share`, { web: true });
    const res = await browser(app).get(`/api/v1${path}`).expect(200);
    expect((res.body as { data: DatabaseDto }).data.people).toEqual({ [member.id]: 'Test' });
    expect(JSON.stringify(res.body)).not.toContain('@');
    await browser(app).get(`/api/v1/pages/${rowId}/people`).expect(401);

    const guest = await signUp(app);
    await owner.call('post', `/pages/${id}/share`, { emails: [guest.email], level: 'view' });
    await guest.call('get', `/pages/${rowId}/people`, undefined, 403);
    const ids = async (user: User) =>
      (await user.call<PersonDto[]>('get', `/pages/${rowId}/people`)).map((p) => p.id).sort();
    expect(await ids(owner)).toEqual([owner.id, member.id, guest.id].sort());
    // Yopiq sahifada mehmon a'zolar ro'yxatini emas, faqat sahifadagilarni ko'radi
    await owner.call('post', `/pages/${id}/share`, { emails: [guest.email], level: 'content' });
    await owner.call('patch', `/pages/${id}/share`, { workspace: 'none' });
    expect(await ids(guest)).toEqual([owner.id, guest.id].sort());
    expect(await ids(owner)).toContain(member.id);
    const other = await owner.createPage('Boshqa');
    await owner.call('patch', `/pages/${other.id}`, { kind: 'database' });
    const elsewhere = await owner.call<PageDto>('post', `/databases/${other.id}/rows`, {});
    expect(await ids(owner)).toContain(guest.id);
    const candidates = await owner.call<PersonDto[]>('get', `/pages/${elsewhere.id}/people`);
    expect(candidates.map((p) => p.id)).not.toContain(guest.id);
  });

  it("yaratgan va oxirgi o'zgartirgan odam ismi faqat shunday ustun bo'lsa beriladi", async () => {
    const { owner, member, add, row, read } = await setup();
    const { id } = await row();
    expect((await read()).people).toEqual({});
    await add('created_by');
    expect((await read()).people).toEqual({ [owner.id]: 'Test' });
    await add('last_edited_by');
    const live = await LiveClient.open(app, { user: member, workspaceId: owner.workspace.id });
    const page = await live.join(id);
    page.type('salom');
    await page.saved();
    live.close();
    expect((await owner.call<PageDto>('get', `/pages/${id}`)).updatedBy).toBe(member.id);
    expect(Object.keys((await read()).people).sort()).toEqual([owner.id, member.id].sort());
  });
});

describe('biriktirish xabari', () => {
  it("boshqa odam biriktirsa bitta xabar keladi, o'ziga va takrorga yo'q", async () => {
    const { owner, member, add, row, set, inbox } = await setup();
    const person = await add('person');
    const { id } = await row({ title: 'Hisobot' });
    const [mine, theirs] = await Promise.all([
      LiveClient.open(app, { user: owner }),
      LiveClient.open(app, { user: member, workspaceId: owner.workspace.id }),
    ]);
    await set(id, person.id, [member.id, owner.id]);
    await set(id, person.id, [owner.id]);
    await set(id, person.id, [owner.id, member.id]);
    expect(await inbox(owner)).toEqual([]);
    expect(await inbox(member)).toMatchObject([
      {
        kind: 'assigned',
        page: { id, title: 'Hisobot' },
        actor: { id: owner.id, name: 'Test' },
        propertyName: 'Person',
        readAt: null,
      },
    ]);
    // Xabar faqat o'sha odamning oynasiga boradi
    await theirs.expect('changed', (m) => m.change.kind === 'notifications');
    expect(mine.of('changed').some((m) => m.change.kind === 'notifications')).toBe(false);
    mine.close();
    theirs.close();
  });

  it("o'qish, arxivlash, hammasini o'qish; begonaniki ochilmaydi", async () => {
    const { owner, member, ws, add, row, inbox } = await setup();
    const person = await add('person');
    await row({ values: { [person.id]: [member.id] } });
    await row({ values: { [person.id]: [member.id] } });
    const [last, first] = await inbox(member);
    await owner.call('patch', `/notifications/${last!.id}`, { read: true }, 404);
    await member.call('patch', `/notifications/${last!.id}`, {}, 422);
    await member.call('patch', `/notifications/${last!.id}`, { read: true });
    expect((await inbox(member, 'unread')).map((n) => n.id)).toEqual([first!.id]);
    await member.call('patch', `/notifications/${last!.id}`, { read: false });
    expect(await inbox(member, 'unread')).toHaveLength(2);
    await member.call('patch', `/notifications/${last!.id}`, { archived: true });
    expect((await inbox(member)).map((n) => n.id)).toEqual([first!.id]);
    expect((await inbox(member, 'archived')).map((n) => n.id)).toEqual([last!.id]);
    await member.call('post', `${ws}/notifications/read`);
    expect(await inbox(member, 'unread')).toEqual([]);
    await member.call('post', `${ws}/notifications/archive-read`);
    expect(await inbox(member)).toEqual([]);
    await member.call('get', `${ws}/notifications?filter=x`, undefined, 422);
    const stranger = await signUp(app);
    await stranger.call('get', `${ws}/notifications`, undefined, 404);
  });

  it("sahifa yopilsa yoki trash'ga tushsa xabari ham ko'rinmaydi", async () => {
    const { owner, member, id, add, row, set, inbox } = await setup();
    const person = await add('person');
    const { id: rowId } = await row({ values: { [person.id]: [member.id] } });
    expect(await inbox(member)).toHaveLength(1);
    await owner.call('post', `/pages/${rowId}/trash`);
    expect(await inbox(member)).toEqual([]);
    await owner.call('post', `/pages/${rowId}/restore`);
    expect(await inbox(member)).toHaveLength(1);
    await owner.call('patch', `/pages/${id}/share`, { workspace: 'none' });
    expect(await inbox(member)).toEqual([]);
    // Ocholmaydigan odam biriktirilsa unga xabar bormaydi
    const { id: hidden } = await row();
    await set(hidden, person.id, [member.id]);
    await owner.call('patch', `/pages/${id}/share`, { workspace: null }, 400);
    await owner.call('patch', `/pages/${id}/share`, { workspace: 'full' });
    expect(await inbox(member)).toHaveLength(1);
  });
});

describe('eslatma', () => {
  it("vaqti kelganda biriktirilganlarga, ular bo'lmasa qo'ygan odamga, faqat bir marta", async () => {
    const { owner, member, add, row, set, inbox } = await setup();
    const date = await add('date');
    const person = await add('person');
    const at = inFuture();
    const [assigned, alone] = [await row({ title: 'A' }), await row({ title: 'B' })];
    await set(assigned.id, person.id, [member.id]);
    await set(assigned.id, date.id, due(at));
    await set(alone.id, date.id, due(at));
    await sendDue(new Date(at.getTime() - 1000));
    expect(await inbox(owner)).toEqual([]);
    await Promise.all([1, 2, 3, 4].map(() => sendDue(at)));
    const reminders = async (user: User) =>
      (await inbox(user)).filter((n) => n.kind === 'reminder');
    expect(await reminders(member)).toMatchObject([
      { page: { title: 'A' }, actor: null, propertyName: 'Date', date: { start: '2026-12-30' } },
    ]);
    expect((await reminders(owner)).map((n) => n.page.title)).toEqual(['B']);
    // Vaqti o'sha-o'sha qolsa qayta yuborilmaydi, yangi vaqt esa yangi eslatma
    await set(alone.id, date.id, due(at, '2026-12-31'));
    await sendDue(at);
    expect(await reminders(owner)).toHaveLength(1);
    const later = inFuture(2);
    await set(alone.id, date.id, due(later));
    await sendDue(later);
    expect(await reminders(owner)).toHaveLength(2);
  });

  it("bekor bo'lgan eslatma yuborilmaydi", async () => {
    const { owner, path, add, row, set, inbox } = await setup();
    const [cleared, dropped, retyped, moved] = [
      await add('date'),
      await add('date'),
      await add('date'),
      await add('date'),
    ];
    const at = inFuture();
    const { id } = await row();
    for (const { id: propertyId } of [cleared, dropped, retyped])
      await set(id, propertyId, due(at));
    await set(id, cleared.id, null);
    await owner.call('delete', `${path}/properties/${dropped.id}`);
    await owner.call('patch', `${path}/properties/${retyped.id}`, { type: 'text' });
    await owner.call('patch', `${path}/properties/${retyped.id}`, { type: 'date' });
    const removed = await row();
    await set(removed.id, moved.id, due(at));
    await owner.call('post', `/pages/${removed.id}/trash`);
    await owner.call('delete', `/pages/${removed.id}`);
    const gone = await row();
    await set(gone.id, moved.id, due(at));
    await owner.call('post', `/pages/${gone.id}/move`, { parentId: null, afterId: null });
    // O'tib ketgan vaqtga qo'yilgani ham jim qoladi
    await set(id, moved.id, due(new Date(Date.now() - HOUR)));
    await sendDue(at);
    expect(await inbox(owner)).toEqual([]);
  });

  it("trash'dagi qatorniki tiklangach keladi, ketgan a'zoniki qo'ygan odamga", async () => {
    const { owner, member, ws, add, row, set, inbox } = await setup();
    const date = await add('date');
    const person = await add('person');
    const at = inFuture();
    const { id } = await row();
    await set(id, person.id, [member.id]);
    await set(id, date.id, due(at));
    await owner.call('delete', `${ws}/members/${member.id}`);
    await owner.call('post', `/pages/${id}/trash`);
    await sendDue(at);
    await owner.call('post', `/pages/${id}/restore`);
    expect(await inbox(owner)).toEqual([]);
    await sendDue(at);
    expect(await inbox(owner)).toMatchObject([{ kind: 'reminder', page: { id } }]);
  });
});

describe('status', () => {
  it("variantlar guruhlar orasida ko'chadi; sukut almashsa eski qatorlar holati o'zgarmaydi", async () => {
    const { owner, path, add, row, read } = await setup();
    const status = await add('status');
    const [todo, doing, done] = status.options.map((o) => o.id) as [string, string, string];
    const old = await row();
    const property = `${path}/properties/${status.id}`;
    const move = (id: string, body: object, code?: number) =>
      owner.call('post', `${property}/options/${id}/move`, body, code);
    await move(doing, { afterId: null, group: 'todo' });
    let state = await read();
    expect(state.properties[0]!.options.map((o) => [o.id, o.group])).toEqual([
      [doing, 'todo'],
      [todo, 'todo'],
      [done, 'complete'],
    ]);
    expect(state.values[old.id]).toEqual({ [status.id]: todo });
    await move(done, { afterId: randomUUID() }, 404);
    await owner.call('patch', property, { defaultOptionId: done, showAs: 'checkbox' });
    state = await read();
    expect(state.properties[0]).toMatchObject({ defaultOptionId: done, showAs: 'checkbox' });
    await owner.call('patch', property, { type: 'text' });
    expect((await read()).properties[0]).not.toHaveProperty('showAs');
  });
});
