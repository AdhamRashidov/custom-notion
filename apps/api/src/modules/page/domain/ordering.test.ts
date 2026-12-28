import { describe, expect, it } from 'vitest';
import { positionAfter, positionAtEnd, type Sibling } from './ordering.js';

const build = (n: number) => {
  const list: Sibling[] = [];
  for (let i = 0; i < n; i++) list.push({ id: String(i), position: positionAtEnd(list) });
  return list;
};

describe('ordering', () => {
  it("oxiriga qo'shilganda tartib o'sib boradi", () => {
    const keys = build(100).map((s) => s.position);
    expect(keys).toEqual([...keys].sort());
    expect(new Set(keys).size).toBe(100);
  });

  it("boshiga va o'rtaga joylaydi", () => {
    const list = build(3);
    expect(positionAfter(list, null) < list[0]!.position).toBe(true);
    const mid = positionAfter(list, '0');
    expect(mid > list[0]!.position && mid < list[1]!.position).toBe(true);
  });

  it("ro'yxatda yo'q qo'shnini rad etadi", () => {
    expect(() => positionAfter(build(2), 'x')).toThrow();
  });
});
