import type { PageDto } from '@nova/shared';
import type { AccessPath, PageAccess } from '../domain/access.js';
import type { Page } from '../domain/page.js';

/** Ko'ruvchi ocholmaydigan otaning id'si berilmaydi: sahifa unga ildizdek ko'rinadi. */
export function toDto(
  page: Page,
  path: AccessPath,
  access: PageAccess,
  isVisible: (pageId: string) => boolean,
): PageDto {
  const s = page.snapshot;
  const visibleId = (id: string | null) => (id && isVisible(id) ? id : null);
  return {
    id: s.id,
    workspaceId: s.workspaceId,
    parentId: visibleId(s.parentId),
    kind: s.kind,
    title: s.title,
    icon: s.icon,
    cover: s.cover,
    coverPosition: s.coverPosition,
    createdBy: s.createdBy,
    updatedBy: s.updatedBy,
    position: s.position,
    trashedAt: s.trashedAt?.toISOString() ?? null,
    trashedRootId: visibleId(s.trashedRootId),
    access: access.level,
    section: access.section,
    isPublic: path.webSource !== undefined,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  };
}
