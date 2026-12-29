import type {
  DatabaseDto,
  DatabaseSchemaDto,
  PageDto,
  PropertyType,
  PropertyValue,
  UpdateViewInput,
} from '@nova/shared';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signUp, startApp, type TestApp } from './helpers.js';

let app: TestApp;
beforeAll(async () => {
  app = await startApp();
});
afterAll(() => app.app.close());

async function setup() {
  const user = await signUp(app);
  const page = await user.createPage('Vazifalar');
  await user.call('patch', `/pages/${page.id}`, { kind: 'database' });
  const path = `/databases/${page.id}`;
  const read = () => user.call<DatabaseDto>('get', path);
  const add = async (type: PropertyType, extra: object = {}) => {
    const before = new Set((await read()).properties.map((p) => p.id));
    const { properties } = await user.call<DatabaseSchemaDto>('post', `${path}/properties`, {
      type,
      ...extra,
    });
    return properties.find((p) => !before.has(p.id))!;
  };
  return {
    user,
    page,
    path,
    read,
    add,
    row: (body: object = {}, status?: number) =>
      user.call<PageDto>('post', `${path}/rows`, body, status),
    set: (rowId: string, propertyId: string, value: PropertyValue | null, status = 200) =>
      user.call<PageDto>('put', `/pages/${rowId}/value`, { propertyId, value }, status),
    option: async (propertyId: string, name: string, status?: number) => {
      const id = randomUUID();
      const body = { id, name, color: 'blue' };
      await user.call('post', `${path}/properties/${propertyId}/options`, body, status);
      return id;
    },
    view: (changes: UpdateViewInput, status = 200) =>
      user.call<DatabaseSchemaDto>(
        'patch',
        `${path}/views/${path.split('/').at(-1)}`,
        changes,
        status,
      ),
  };
}

describe('database', () => {
  it("sahifa database'ga aylanadi, oddiy sahifa esa database emas", async () => {
    const { user, read } = await setup();
    expect(await read()).toMatchObject({
      properties: [],
      views: [{ name: 'Table', layout: 'table' }],
      values: {},
    });
    const plain = await user.createPage('Oddiy');
    await user.call('get', `/databases/${plain.id}`, undefined, 404);
    await user.call('post', `/databases/${plain.id}/rows`, {}, 404);
    await user.call('post', `/databases/${plain.id}/properties`, { type: 'text' }, 404);
    await user.call('patch', `/pages/${plain.id}`, { kind: 'page' }, 422);
  });

  it("ustunlar: qo'shish, nomlash, surish, o'chirish", async () => {
    const { user, path, add, read } = await setup();
    const a = await add('text');
    const b = await add('text');
    const first = await add('number', { afterId: null, name: 'Narx' });
    expect((await read()).properties.map((p) => p.name)).toEqual(['Narx', 'Text', 'Text 1']);
    await user.call('patch', `${path}/properties/${b.id}`, { name: 'narx' }, 400);
    await user.call('patch', `${path}/properties/${b.id}`, { name: 'Name' }, 400);
    await user.call('patch', `${path}/properties/${b.id}`, { name: 'Izoh' });
    await user.call('post', `${path}/properties/${first.id}/move`, { afterId: b.id }, 201);
    await user.call('delete', `${path}/properties/${a.id}`);
    expect((await read()).properties.map((p) => p.name)).toEqual(['Izoh', 'Narx']);
    await user.call('delete', `${path}/properties/${a.id}`, undefined, 404);
  });

  it("qator qiymatlari turiga qarab tekshiriladi, bo'shatiladi va bir-biriga tegmaydi", async () => {
    const { add, row, set, option, read } = await setup();
    const text = await add('text');
    const number = await add('number');
    const date = await add('date');
    const check = await add('checkbox');
    const tags = await add('multi_select');
    const created = await add('created_time');
    const tag = await option(tags.id, 'Muhim');
    const { id } = await row({ title: 'A' });
    const values = {
      [text.id]: 'salom',
      [number.id]: 1.5,
      [date.id]: { start: '2026-12-28', end: null },
      [check.id]: true,
      [tags.id]: [tag],
    };
    await Promise.all(Object.entries(values).map(([pid, value]) => set(id, pid, value)));
    expect((await read()).values[id]).toEqual(values);

    await set(id, number.id, 'matn', 422);
    await set(id, tags.id, [randomUUID()], 422);
    await set(id, tags.id, [tag, tag], 422);
    await set(id, date.id, { start: '2026-02-31', end: null }, 422);
    await set(id, date.id, { start: '2026-12-28', end: '2026-12-27' }, 422);
    await set(id, created.id, 'x', 422);
    await set(id, randomUUID(), 'x', 404);

    await set(id, text.id, null);
    expect((await read()).values[id]).not.toHaveProperty(text.id);
    expect((await read()).values[id]).toMatchObject({ [number.id]: 1.5 });
  });

  it("qator boshiga yoki oxiriga qiymati bilan qo'shiladi; xato qiymat qator qoldirmaydi", async () => {
    const { user, page, add, row, read } = await setup();
    const number = await add('number');
    const last = await row({ title: 'oxirgi' });
    const first = await row({ title: 'birinchi', atStart: true, values: { [number.id]: 7 } });
    await row({ title: 'xato', values: { [number.id]: 'x' } }, 422);
    const pages = await user.call<PageDto[]>('get', `/workspaces/${page.workspaceId}/pages`);
    expect(pages.filter((p) => p.parentId === page.id).map((p) => p.id)).toEqual([
      first.id,
      last.id,
    ]);
    expect((await read()).values).toEqual({ [first.id]: { [number.id]: 7 } });
  });

  it('tur almashganda qiymatlar yangi turga o`tadi', async () => {
    const { user, path, add, row, set, read } = await setup();
    const property = await add('text');
    const [a, b, c] = [await row(), await row(), await row()];
    await set(a.id, property.id, '1,250');
    await set(b.id, property.id, 'Uy');
    const change = async (type: PropertyType) => {
      await user.call('patch', `${path}/properties/${property.id}`, { type });
      const { properties, values } = await read();
      return {
        property: properties[0]!,
        cells: [a, b, c].map((r) => values[r.id]?.[property.id]),
      };
    };
    const select = await change('select');
    const [x, y] = select.property.options;
    expect(select.property.name).toBe('Select');
    expect([x!.name, y!.name]).toEqual(['1,250', 'Uy']);
    expect(select.cells).toEqual([x!.id, y!.id, undefined]);
    const status = await change('status');
    expect(status.property.options.map((o) => o.group)).toEqual(['todo', 'todo']);
    expect((await change('text')).cells.slice(0, 2)).toEqual(['1,250', 'Uy']);
    expect((await change('number')).cells.slice(0, 2)).toEqual([1250, undefined]);
  });

  it('variantlar: takror nom rad etiladi, takror id zararsiz, oxirgi status qoladi', async () => {
    const { user, path, add, option, row, set, read } = await setup();
    const select = await add('select');
    const id = await option(select.id, 'Bir');
    await option(select.id, 'bir', 400);
    const options = `${path}/properties/${select.id}/options`;
    await user.call('post', options, { id, name: 'Bir', color: 'blue' });
    await user.call('patch', `${options}/${id}`, { name: 'Yangi', color: 'red' });
    expect((await read()).properties[0]!.options).toEqual([{ id, name: 'Yangi', color: 'red' }]);
    const { id: rowId } = await row();
    await set(rowId, select.id, id);
    await user.call('delete', `${options}/${id}`);
    await set(rowId, select.id, id, 422);

    const status = await add('status');
    const [first, ...others] = status.options;
    const statusOptions = `${path}/properties/${status.id}/options`;
    for (const o of others) await user.call('delete', `${statusOptions}/${o.id}`);
    await user.call('delete', `${statusOptions}/${first!.id}`, undefined, 400);
    const text = await add('text');
    await option(text.id, 'x', 400);
  });

  it("ko'rinish saqlanadi va faqat mavjud ustunlarga ishora qiladi", async () => {
    const { user, path, add, view, read } = await setup();
    const { id } = await add('number');
    const filter = { id: randomUUID(), propertyId: id, operator: 'is' as const, value: 1 };
    const sorts = [
      { propertyId: 'title', direction: 'ascending' as const },
      { propertyId: id, direction: 'descending' as const },
    ];
    await view({ name: 'Mening', hidden: [id, randomUUID()], filters: [filter], sorts });
    await view({ widths: { title: 300, [id]: 120 } });
    await view({ widths: { [id]: 5 } }, 422);
    expect((await read()).views[0]).toMatchObject({
      name: 'Mening',
      hidden: [id],
      wrapped: [],
      widths: { title: 300, [id]: 120 },
      filters: [filter],
      sorts,
    });
    await user.call('delete', `${path}/properties/${id}`);
    expect((await read()).views[0]).toMatchObject({
      hidden: [],
      widths: { title: 300 },
      filters: [],
      sorts: [sorts[0]],
    });
  });

  it("bir database'da bir nechta ko'rinish: qo'shiladi, nusxalanadi, tartiblanadi, o'chiriladi", async () => {
    const { user, path, add, read } = await setup();
    const status = await add('status');
    const views = `${path}/views`;
    const [board, copy, calendar] = [randomUUID(), randomUUID(), randomUUID()];
    await user.call('post', views, { id: board, layout: 'board' });
    await user.call('post', views, { id: board, layout: 'board' }); // qayta yuborilgan so'rov
    await user.call('patch', `${views}/${board}`, { name: 'Ishlar', hiddenGroups: ['x'] });
    await user.call('post', views, { id: copy, layout: 'board', copyOf: board });
    await user.call('post', views, { id: calendar, layout: 'calendar' });
    const state = await read();
    const date = state.properties.find((p) => p.type === 'date')!;
    expect(state.views.map((v) => [v.name, v.layout, v.groupBy, v.dateBy])).toEqual([
      ['Table', 'table', null, null],
      ['Ishlar', 'board', status.id, null],
      ['Ishlar', 'board', status.id, null],
      ['Calendar', 'calendar', null, date.id],
    ]);
    // Kalendar uchun yaratilgan ustun kartalarda yashirin, jadvalda ko'rinadi
    expect(state.views.map((v) => v.hidden.includes(date.id))).toEqual([false, true, true, true]);

    // Har ko'rinish o'z odaticha ochadi, almashtirilganda ham
    expect(state.views.map((v) => v.openIn)).toEqual(['side', 'side', 'side', 'center']);
    await user.call('patch', `${views}/${copy}`, { layout: 'calendar' });
    expect((await read()).views[2]).toMatchObject({ layout: 'calendar', openIn: 'center' });

    await user.call('post', `${views}/${calendar}/move`, { afterId: null });
    await user.call('delete', `${views}/${copy}`);
    expect((await read()).views.map((v) => v.layout)).toEqual(['calendar', 'table', 'board']);
    // Boardning ustuni o'chirilsa u boshqasiga o'tadi, bo'lmasa yangisini yaratadi
    await user.call('delete', `${path}/properties/${status.id}`);
    const after = await read();
    const created = after.properties.find((p) => p.type === 'status')!;
    expect(after.views[2]).toMatchObject({ groupBy: created.id, hiddenGroups: [] });
    for (const { id } of after.views.slice(1)) await user.call('delete', `${views}/${id}`);
    await user.call('delete', `${views}/${after.views[0]!.id}`, undefined, 400);
    await user.call('patch', `${views}/${randomUUID()}`, { name: 'x' }, 404);
  });

  it("o'chirilgan variant filtrdan ham chiqadi; kengliklar bir-birini bosmaydi", async () => {
    const { user, path, add, read } = await setup();
    const { id } = await add('select');
    const optionId = randomUUID();
    const property = `${path}/properties/${id}`;
    await user.call('post', `${property}/options`, { id: optionId, name: 'Bir', color: 'gray' });
    const filter = { id: randomUUID(), propertyId: id, operator: 'is', value: [optionId] };
    await user.call('patch', `${path}/views/${path.split('/').at(-1)}`, {
      filters: [filter],
      widths: { title: 300 },
    });
    await user.call('patch', `${path}/views/${path.split('/').at(-1)}`, { widths: { [id]: 120 } });
    await user.call('delete', `${property}/options/${optionId}`);
    expect((await read()).views[0]).toMatchObject({
      filters: [{ ...filter, value: [] }],
      widths: { title: 300, [id]: 120 },
    });
  });

  it("begona kira olmaydi, trash'dagi database o'zgarmaydi, tiklansa hammasi joyida", async () => {
    const { user, page, path, add, row, set, read } = await setup();
    const { id: pid } = await add('text');
    const { id: rowId } = await row();
    await set(rowId, pid, 'qiymat');
    const stranger = await signUp(app);
    await stranger.call('get', path, undefined, 404);
    await stranger.call('post', `${path}/rows`, {}, 404);
    await stranger.call('patch', `${path}/views/${path.split('/').at(-1)}`, { name: 'x' }, 404);
    await stranger.call('put', `/pages/${rowId}/value`, { propertyId: pid, value: 'x' }, 404);

    await user.call('post', `/pages/${page.id}/trash`);
    await row({}, 400);
    await set(rowId, pid, 'x', 400);
    await user.call('post', `${path}/properties`, { type: 'text' }, 400);
    await user.call('post', `/pages/${page.id}/restore`);
    expect((await read()).values[rowId]).toEqual({ [pid]: 'qiymat' });
  });

  it("bir vaqtda qo'shilgan ustunlar va tur almashuvi yozuvni buzmaydi", async () => {
    const { user, path, add, row, set, read } = await setup();
    const property = await add('text');
    const { id: rowId } = await row();
    const post = () => user.agent.post(`/api/v1${path}/properties`).send({ type: 'text' });
    await Promise.all([post(), post(), post(), post()]);
    expect(new Set((await read()).properties.map((p) => p.name)).size).toBe(5);

    const write = (value: string) =>
      user.agent.put(`/api/v1/pages/${rowId}/value`).send({ propertyId: property.id, value });
    await set(rowId, property.id, '1');
    await Promise.all([
      write('2'),
      user.agent.patch(`/api/v1${path}/properties/${property.id}`).send({ type: 'number' }),
      write('3'),
    ]);
    expect(typeof (await read()).values[rowId]![property.id]).toBe('number');
  });
});

describe('ommaviy amallar', () => {
  it('bitta qiymat hamma qatorga yoziladi', async () => {
    const db = await setup();
    const { id } = await db.add('number');
    const rows = [await db.row(), await db.row()];
    const body = { rowIds: rows.map((r) => r.id), propertyId: id, value: 5 };
    await db.user.call('put', `${db.path}/values`, body);
    const { values } = await db.read();
    expect(rows.map((r) => values[r.id]![id])).toEqual([5, 5]);
  });

  it("bittasi begona bo'lsa hech biri o'zgarmaydi", async () => {
    const [db, other] = [await setup(), await setup()];
    const { id } = await db.add('number');
    const [mine, foreign] = [await db.row({ values: { [id]: 1 } }), await other.row()];
    const rowIds = [mine.id, foreign.id];
    await db.user.call('put', `${db.path}/values`, { rowIds, propertyId: id, value: 5 }, 404);
    expect((await db.read()).values[mine.id]).toEqual({ [id]: 1 });
    await db.user.call('post', '/pages/trash', { ids: rowIds }, 404);
    expect((await db.read()).values[mine.id]).toEqual({ [id]: 1 });
  });

  it("birga o'chiriladi va birga tiklanadi", async () => {
    const db = await setup();
    const { id } = await db.add('number');
    const rows = [await db.row({ values: { [id]: 1 } }), await db.row({ values: { [id]: 2 } })];
    const ids = rows.map((r) => r.id);
    await db.user.call('post', '/pages/trash', { ids });
    expect((await db.read()).values).toEqual({});
    await db.user.call('post', '/pages/restore', { ids });
    expect(Object.keys((await db.read()).values).sort()).toEqual(ids.sort());
  });

  it("tahrir va o'chirish to'qnashsa ham, kimdir oldinroq o'chirgan bo'lsa ham bajariladi", async () => {
    const db = await setup();
    const { id } = await db.add('number');
    const rows = await Promise.all(Array.from({ length: 12 }, () => db.row()));
    const ids = rows.map((r) => r.id);
    const body = { rowIds: ids, propertyId: id, value: 7 };
    await Promise.all([
      db.user.call('put', `${db.path}/values`, body, 200),
      db.user.call('post', '/pages/trash', { ids: ids.toReversed() }, 200),
    ]);
    await db.user.call('post', `/pages/${ids[0]}/restore`);
    await db.user.call('put', `${db.path}/values`, { ...body, value: 8 }, 200);
    expect((await db.read()).values).toEqual({ [ids[0]!]: { [id]: 8 } });
    await db.user.call('post', '/pages/restore', { ids });
    await db.user.call('post', '/pages/trash', { ids: ids.slice(0, 2) });
    await db.user.call('post', '/pages/trash', { ids });
  });

  it('filtrdagi begona odamning ismi chiqmaydi', async () => {
    const [db, stranger] = [await setup(), await setup()];
    const { id } = await db.add('person');
    const filters = [
      {
        id: randomUUID(),
        propertyId: id,
        operator: 'contains',
        value: [stranger.user.id, db.user.id],
      },
    ];
    const [view] = (await db.read()).views;
    await db.user.call('patch', `${db.path}/views/${view!.id}`, { filters });
    expect(Object.keys((await db.read()).people)).toEqual([db.user.id]);
  });

  it("yangi Board kontentni o'raydi", async () => {
    const db = await setup();
    const id = randomUUID();
    await db.user.call('post', `${db.path}/views`, { id, layout: 'board' });
    expect((await db.read()).views.at(-1)?.wrapped).toEqual(['title']);
  });
});
