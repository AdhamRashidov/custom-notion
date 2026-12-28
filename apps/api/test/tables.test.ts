import type {
  DatabaseDto,
  DatabaseSchemaDto,
  PageDto,
  PropertyType,
  PropertyValue,
  TableView,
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
    view: (changes: Partial<TableView>, status = 200) =>
      user.call<DatabaseSchemaDto>('patch', `${path}/view`, changes, status),
  };
}

describe('database', () => {
  it("sahifa database'ga aylanadi, oddiy sahifa esa database emas", async () => {
    const { user, read } = await setup();
    expect(await read()).toMatchObject({ properties: [], view: { name: 'Table' }, values: {} });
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
    expect((await read()).view).toEqual({
      name: 'Mening',
      hidden: [id],
      wrapped: [],
      widths: { title: 300, [id]: 120 },
      filters: [filter],
      sorts,
    });
    await user.call('delete', `${path}/properties/${id}`);
    expect((await read()).view).toMatchObject({
      hidden: [],
      widths: { title: 300 },
      filters: [],
      sorts: [sorts[0]],
    });
  });

  it("o'chirilgan variant filtrdan ham chiqadi; kengliklar bir-birini bosmaydi", async () => {
    const { user, path, add, read } = await setup();
    const { id } = await add('select');
    const optionId = randomUUID();
    const property = `${path}/properties/${id}`;
    await user.call('post', `${property}/options`, { id: optionId, name: 'Bir', color: 'gray' });
    const filter = { id: randomUUID(), propertyId: id, operator: 'is', value: [optionId] };
    await user.call('patch', `${path}/view`, { filters: [filter], widths: { title: 300 } });
    await user.call('patch', `${path}/view`, { widths: { [id]: 120 } });
    await user.call('delete', `${property}/options/${optionId}`);
    expect((await read()).view).toMatchObject({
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
    await stranger.call('patch', `${path}/view`, { name: 'x' }, 404);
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
