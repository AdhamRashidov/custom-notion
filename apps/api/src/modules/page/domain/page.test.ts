import { describe, expect, it } from 'vitest';
import { Page } from './page.js';

const active = Page.create({
  workspaceId: 'w',
  parentId: null,
  kind: 'page' as const,
  title: 'A',
  icon: null,
  position: 'a0',
  createdBy: 'u',
  isPrivate: false,
});
const trashedWith = (trashedRootId: string) =>
  Page.restoreFrom({ ...active.snapshot, trashedAt: new Date(), trashedRootId });

describe('Page', () => {
  it('yangi sahifa faol va trash ildizi emas', () => {
    expect(active.isTrashed).toBe(false);
    expect(() => active.assertActive()).not.toThrow();
    expect(() => active.assertTrashRoot()).toThrow('itself moved to Trash');
  });

  it("o'zi o'chirilgan sahifa faol emas, lekin trash ildizi", () => {
    const page = trashedWith(active.snapshot.id);
    expect(() => page.assertActive()).toThrow('in Trash');
    expect(() => page.assertTrashRoot()).not.toThrow();
  });

  it("ota bilan birga o'chirilgan sahifa trash ildizi emas", () => {
    const page = trashedWith('parent');
    expect(() => page.assertActive()).toThrow('in Trash');
    expect(() => page.assertTrashRoot()).toThrow('itself moved to Trash');
  });
});
