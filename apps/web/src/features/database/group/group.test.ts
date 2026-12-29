import type { PageDto, Property, PropertyValue } from '@nova/shared';
import { describe, expect, it } from 'vitest';
import type { Row } from '../rows';
import { groupRows, moveKey, placeInList, valueInGroup } from './group';

const VIEW = { groupOrder: [], hiddenGroups: [], hideEmptyGroups: false };
const option = (id: string, group?: 'todo' | 'in_progress' | 'complete') => ({
  id,
  name: id.toUpperCase(),
  color: 'gray' as const,
  group,
});
const property = (type: Property['type'], options: Property['options'] = []): Property => ({
  id: 'p',
  name: 'Ustun',
  type,
  options,
});
const row = (id: string, value?: PropertyValue): Row => ({
  page: { id, title: id, createdBy: 'ali', createdAt: '2026-12-05T10:00:00Z' } as PageDto,
  values: value === undefined ? {} : { p: value },
});
const group = (p: Property, rows: Row[], view = {}) =>
  groupRows(rows, p, { ...VIEW, ...view }, (id) => `@${id}`);
const summary = (groups: { label: string; rows: Row[] }[]) =>
  groups.map((g) => `${g.label}:${g.rows.map((r) => r.page.id).join()}`);

describe('groupRows', () => {
  const select = property('select', [option('a'), option('b')]);

  it('Select: avval qiymatsizlar, keyin variantlar tartibida, bo`shlari ham', () => {
    const rows = [row('1', 'b'), row('2'), row('3', 'b')];
    expect(summary(group(select, rows).shown)).toEqual(['No Ustun:2', 'A:', 'B:1,3']);
  });

  it('Status uch guruh tartibida va "No" guruhisiz; qiymatsizi sukut holatida', () => {
    const status = property('status', [option('done', 'complete'), option('new', 'todo')]);
    expect(summary(group(status, [row('1'), row('2', 'done')]).shown)).toEqual(['NEW:1', 'DONE:2']);
  });

  it('Multi-select qatori har bir guruhida turadi', () => {
    const multi = property('multi_select', [option('a'), option('b')]);
    expect(summary(group(multi, [row('1', ['b', 'a'])]).shown)).toEqual([
      'No Ustun:',
      'A:1',
      'B:1',
    ]);
  });

  it('qo`lda qo`yilgan tartib, yashirilgan va bo`sh guruhlar', () => {
    const rows = [row('1', 'a')];
    const { all, shown, hidden } = group(select, rows, {
      groupOrder: ['b', 'a'],
      hiddenGroups: ['b'],
      hideEmptyGroups: true,
    });
    expect(all.map((g) => g.key)).toEqual(['b', 'a', '']);
    expect(summary(shown)).toEqual(['A:1']);
    expect(summary(hidden)).toEqual(['B:']);
  });

  it('Checkbox, son, matn, sana va odam', () => {
    expect(summary(group(property('checkbox'), [row('1', true), row('2')]).shown)).toEqual([
      'Unchecked:2',
      'Checked:1',
    ]);
    expect(summary(group(property('number'), [row('1', 10), row('2', 9)]).shown)).toEqual([
      'No Ustun:',
      '9:2',
      '10:1',
    ]);
    const dates = [row('1', { start: '2027-01-02', end: null }), row('2')];
    expect(summary(group(property('date'), dates).shown)).toEqual(['No Ustun:2', 'January 2027:1']);
    expect(summary(group(property('person'), [row('1', ['x', 'y'])]).shown)).toEqual([
      'No Ustun:',
      '@x:1',
      '@y:1',
    ]);
    expect(summary(group(property('created_by'), [row('1')]).shown)).toEqual(['@ali:1']);
  });

  it('uzun matnning kaliti sozlamaga sig`adi, qiymati to`liq qoladi', () => {
    const text = 'x'.repeat(500);
    const found = group(property('text'), [row('1', text)]).shown[1]!;
    expect([found.key.length, found.value]).toEqual([200, text]);
  });
});

describe('valueInGroup', () => {
  it('ko`p qiymatlida faqat chiqqan guruhining qiymati almashadi', () => {
    const multi = property('multi_select');
    expect(valueInGroup(multi, ['a', 'c'], 'a', { key: 'b', value: ['b'] })).toEqual(['c', 'b']);
    expect(valueInGroup(multi, ['a', 'b'], 'a', { key: 'b', value: ['b'] })).toEqual(['b']);
    expect(valueInGroup(multi, ['a', 'c'], 'a', { key: '', value: null })).toBeNull();
  });

  it('sana kuni, soati, davomiyligi va eslatmasi bilan suriladi', () => {
    const current = {
      start: '2026-01-31T09:30',
      end: '2026-02-01T10:00',
      reminder: { before: '1_day' as const, at: new Date('2026-01-30T09:30').toISOString() },
    };
    expect(
      valueInGroup(property('date'), current, '2026-01', { key: '2026-02', value: current }),
    ).toEqual({
      start: '2026-02-28T09:30',
      end: '2026-03-01T10:00',
      reminder: { before: '1_day', at: new Date('2026-02-27T09:00').toISOString() },
    });
  });
});

describe('tartib', () => {
  const all = ['a', 'b', 'c', 'd'];
  it('qator guruhdagi emas, butun ro`yxatdagi qo`shnisi bo`yicha joylashadi', () => {
    expect(placeInList(all, ['a', 'c'], 'a', { id: 'c', after: false })).toBe('b');
    expect(placeInList(all, ['a', 'c'], 'c', { id: 'a', after: false })).toBeNull();
    expect(placeInList(all, ['a', 'c'], 'd', { id: null, after: true })).toBe('c');
    expect(placeInList(all, [], 'd', { id: null, after: true })).toBeUndefined();
    expect(placeInList(all, ['a'], 'a', { id: 'a', after: true })).toBeUndefined();
  });

  it('guruh ko`chiriladi', () => {
    expect(moveKey(all, 'd', 'a')).toEqual(['a', 'd', 'b', 'c']);
    expect(moveKey(all, 'c', null)).toEqual(['c', 'a', 'b', 'd']);
  });
});
