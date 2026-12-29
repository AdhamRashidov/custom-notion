import type { PageDto } from '@nova/shared';
import { describe, expect, it } from 'vitest';
import { accessChangeFor, pageTargets, rootTargets } from './move-targets';

const page = (id: string, changes: Partial<PageDto> = {}): PageDto => ({
  id,
  workspaceId: 'w',
  parentId: null,
  kind: 'page',
  title: id,
  icon: null,
  cover: null,
  coverPosition: 50,
  createdBy: null,
  updatedBy: null,
  position: 'a0',
  trashedAt: null,
  trashedRootId: null,
  access: 'full',
  section: 'workspace',
  isPublic: false,
  createdAt: '',
  updatedAt: '',
  ...changes,
});

describe('sahifani ko`chirish joylari', () => {
  it("o'zi, ichi, hozirgi otasi va yoza olmaydigan sahifa taklif qilinmaydi", () => {
    const moved = page('moved', { parentId: 'parent' });
    const pages = [
      page('parent'),
      moved,
      page('child', { parentId: 'moved' }),
      page('grandchild', { parentId: 'child' }),
      page('readonly', { access: 'view' }),
      page('free', { access: 'content' }),
    ];
    expect(pageTargets(pages, moved).map((p) => p.id)).toEqual(['free']);
  });

  it("ildizdagi sahifaga faqat boshqa bo'lim taklif qilinadi", () => {
    expect(rootTargets(page('a'))).toEqual(['private']);
    expect(rootTargets(page('a', { section: 'private' }))).toEqual(['workspace']);
    expect(rootTargets(page('a', { section: 'shared' }))).toEqual(['workspace']);
    expect(rootTargets(page('a', { parentId: 'b' }))).toEqual(['workspace', 'private']);
  });

  it("huquq faqat bo'limga mos kelmaganda o'zgaradi", () => {
    const open = page('a', { access: 'full' });
    const closed = page('a', { section: 'private' });
    expect(accessChangeFor('workspace', open)).toBeNull();
    expect(accessChangeFor('workspace', closed)).toEqual({ workspace: 'full' });
    expect(accessChangeFor('private', open)).toEqual({ workspace: 'none', web: false });
    expect(accessChangeFor('private', closed)).toBeNull();
    const published = page('a', { section: 'private', isPublic: true });
    expect(accessChangeFor('private', published)).toEqual({ workspace: 'none', web: false });
  });
});
