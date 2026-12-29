import type { PageDto } from '@nova/shared';
import type { PageAccess } from '../domain/access.js';
import type { Page } from '../domain/page.js';

/** `parentVisible`: ko'ruvchi ocholmaydigan otaning id'si berilmaydi, sahifa unga ildizdek ko'rinadi. */
export function toDto(page: Page, access: PageAccess, parentVisible: boolean): PageDto {
  const s = page.snapshot;
  return {
    id: s.id,
    workspaceId: s.workspaceId,
    parentId: parentVisible ? s.parentId : null,
    kind: s.kind,
    title: s.title,
    icon: s.icon,
    position: s.position,
    trashedAt: s.trashedAt?.toISOString() ?? null,
    trashedRootId: s.trashedRootId,
    access: access.level,
    section: access.section,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  };
}
