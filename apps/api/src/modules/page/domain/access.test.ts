import type { AccessLevel, WorkspaceAccess } from '@nova/shared';
import { describe, expect, it } from 'vitest';
import { AccessTree, type Grant, type Viewer } from './access.js';
import { Page } from './page.js';

const page = (
  id: string,
  parentId: string | null,
  workspaceAccess: WorkspaceAccess | null = null,
  webAccess = false,
) => {
  const base = Page.create({
    workspaceId: 'w',
    parentId,
    kind: 'page',
    title: id,
    icon: null,
    position: 'a0',
    createdBy: 'u',
    isPrivate: false,
  });
  return Page.restoreFrom({ ...base.snapshot, id, workspaceAccess, webAccess });
};
const grant = (pageId: string, email: string, level: AccessLevel): Grant => ({
  pageId,
  email,
  level,
});
const member: Viewer = { email: 'm', isMember: true };
const guest: Viewer = { email: 'g', isMember: false };

/** Ota, bola va nevara: yo'l nevaradan boshlanadi. */
const pathOf = (settings: [WorkspaceAccess | null, boolean?][], grants: Grant[] = []) => {
  const pages = settings.map(([access, web], i) =>
    page(String(i), i ? String(i - 1) : null, access, web),
  );
  return new AccessTree(pages, grants).path(pages.at(-1)!);
};

describe('sahifa huquqi', () => {
  it("sozlanmagan sahifa a'zolarga to'liq ochiq, mehmonga yopiq", () => {
    const path = pathOf([[null], [null]]);
    expect(path.resolve(member)).toEqual({ level: 'full', section: 'workspace' });
    expect(path.resolve(guest)).toBeNull();
    expect(path.resolve(null)).toBeNull();
  });

  it('eng yaqin sozlama ustun: ota ochiq, bola faqat o`qish', () => {
    expect(pathOf([['full'], ['view'], [null]]).resolve(member)?.level).toBe('view');
    const lowered = [grant('0', 'g', 'full'), grant('1', 'g', 'view')];
    expect(pathOf([[null], [null], [null]], lowered).resolve(guest)?.level).toBe('view');
  });

  it("odamning o'ziga berilgan huquq workspace'nikidan ustun, past bo'lsa ham", () => {
    expect(pathOf([['view']], [grant('0', 'm', 'edit')]).resolve(member)?.level).toBe('edit');
    const lowered = pathOf([['full'], [null]], [grant('0', 'm', 'view')]);
    expect(lowered.resolve(member)).toEqual({ level: 'view', section: 'workspace' });
    expect(lowered.resolve({ email: 'boshqa', isMember: true })?.level).toBe('full');
  });

  it("hamma a'zosi pasaytirilgan sahifa boshqaruvsiz hisoblanadi", () => {
    const path = pathOf([['full']], [grant('0', 'm', 'view'), grant('0', 'g', 'full')]);
    expect(path.isManagedBy(new Set(['m']))).toBe(false);
    expect(path.isManagedBy(new Set(['m', 'boshqa']))).toBe(true);
  });

  it('yopiq sahifada yuqoridagi huquqlar, havola ham, uziladi', () => {
    const above = [grant('0', 'g', 'full'), grant('0', 'm', 'full')];
    const path = pathOf([['full', true], ['none'], [null]], above);
    expect(path.resolve(guest)).toBeNull();
    expect(path.resolve(member)).toBeNull();
    expect(path.webSource).toBeUndefined();
    const own = pathOf([['full'], ['none'], [null]], [grant('1', 'm', 'edit')]);
    expect(own.resolve(member)).toEqual({ level: 'edit', section: 'private' });
  });

  it("yopiq sahifa ichidagi ochiq sahifani a'zolar ko'radi", () => {
    expect(pathOf([['none'], ['view']]).resolve(member)).toEqual({
      level: 'view',
      section: 'workspace',
    });
  });

  it("bo'lim: bir kishi = private, ko'pchilik yoki mehmon = shared", () => {
    const [mine, theirs] = [grant('0', 'm', 'full'), grant('0', 'g', 'view')];
    expect(pathOf([['none']], [mine]).resolve(member)?.section).toBe('private');
    expect(pathOf([['none']], [mine, theirs]).resolve(member)?.section).toBe('shared');
    expect(pathOf([['none']], [theirs]).resolve(guest)?.section).toBe('shared');
  });

  it('otasi topilmasa sahifa ochilib ketmaydi', () => {
    const orphan = page('1', 'yoq');
    expect(new AccessTree([orphan], []).path(orphan).resolve(member)).toBeNull();
  });
});
