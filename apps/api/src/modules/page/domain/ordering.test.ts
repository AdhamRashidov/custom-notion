import { describe, expect, it } from 'vitest';
import { MAX_POSITION_LENGTH, type Sibling, slotAfter, slotAtEnd } from './ordering.js';

const build = (n: number) => {
  const list: Sibling[] = [];
  for (let i = 0; i < n; i++) list.push({ id: String(i), position: slotAtEnd(list).position });
  return list;
};

describe('ordering', () => {
  it("oxiriga qo'shilganda tartib o'sib boradi", () => {
    const keys = build(100).map((s) => s.position);
    expect(keys).toEqual([...keys].sort());
    expect(new Set(keys).size).toBe(100);
  });

  it("boshiga va o'rtaga joylaydi, qo'shnilarga tegmaydi", () => {
    const list = build(3);
    const first = slotAfter(list, null);
    expect(first.position < list[0]!.position).toBe(true);
    const mid = slotAfter(list, '0');
    expect(mid.position > list[0]!.position && mid.position < list[1]!.position).toBe(true);
    expect([first.renumbered, mid.renumbered]).toEqual([[], []]);
  });

  it("ro'yxatda yo'q qo'shnini rad etadi", () => {
    expect(() => slotAfter(build(2), 'x')).toThrow('not in this list');
  });

  it("kalit chegaradan uzaysa ro'yxatni tartibini saqlab qayta raqamlaydi", () => {
    const list: Sibling[] = [
      { id: 'a', position: 'a0' },
      { id: 'b', position: `a0${'0'.repeat(MAX_POSITION_LENGTH)}1` },
      { id: 'c', position: 'a1' },
    ];
    const { position, renumbered } = slotAfter(list, 'a');
    expect(renumbered.map((s) => s.id)).toEqual(['a', 'b', 'c']);
    const [a, b, c] = renumbered.map((s) => s.position);
    const keys = [a!, position, b!, c!];
    expect(keys).toEqual([...keys].sort());
    expect(new Set(keys).size).toBe(4);
    expect(Math.max(...keys.map((k) => k.length))).toBeLessThan(10);
  });
});
