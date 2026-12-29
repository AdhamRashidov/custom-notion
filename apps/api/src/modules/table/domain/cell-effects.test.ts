import type { Property, RowValues } from '@nova/shared';
import { describe, expect, it } from 'vitest';
import { addedPeople, assignedPeople, dateToRemind, reminderChanges } from './cell-effects.js';

const property = (id: string, type: Property['type']): Property => ({
  id,
  name: id,
  type,
  options: [],
});
const properties = [property('p', 'person'), property('q', 'person'), property('d', 'date')];
const at = '2026-12-30T04:00:00.000Z';
const date = { start: '2026-12-30', end: null, reminder: { before: 'at_time' as const, at } };

describe('katak oqibatlari', () => {
  it("faqat shu yozuvda qo'shilgan odamlar sanaladi", () => {
    const before: RowValues = { p: ['a'], q: ['b'] };
    const added = (values: RowValues) =>
      addedPeople(properties, before, values).map((x) => [x.property.id, x.userIds]);
    expect(added({ p: ['a', 'c'] })).toEqual([['p', ['c']]]);
    expect(added({ p: ['a'] })).toEqual([]);
    expect(added({ q: ['a'], d: date })).toEqual([['q', ['a']]]);
    expect(addedPeople(properties, before, { p: null })).toEqual([]);
    expect(assignedPeople(properties, { p: ['a', 'b'], q: ['b'] })).toEqual(['a', 'b']);
  });

  it("tegilmagan sana eslatmasi o'zgarmaydi, tozalangani bekor bo'ladi", () => {
    expect(reminderChanges(properties, { p: ['a'] })).toEqual([]);
    expect(reminderChanges(properties, { d: null })).toEqual([{ propertyId: 'd', remindAt: null }]);
    expect(reminderChanges(properties, { d: date })).toEqual([
      { propertyId: 'd', remindAt: new Date(at) },
    ]);
  });

  it("eslatma faqat katakdagi sana o'sha bo'lsa yuboriladi", () => {
    expect(dateToRemind(properties[2], { d: date }, new Date(at))).toEqual(date);
    expect(dateToRemind(properties[2], { d: date }, new Date(0))).toBeNull();
    expect(dateToRemind(properties[2], {}, new Date(at))).toBeNull();
    expect(dateToRemind(undefined, { d: date }, new Date(at))).toBeNull();
  });
});
