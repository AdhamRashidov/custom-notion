import type { PageDto } from '@nova/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useWorkspaceRole } from '@/features/workspaces/use-workspaces';
import { can } from './page-permissions';

/** Nusxa aslining yonida paydo bo'ladi, shuning uchun o'sha joyga sahifa qo'sha olish kerak. */
export function useCanDuplicate(page: PageDto): boolean {
  // Faqat keshdan: havola orqali kirgan odamda ro'yxat yo'q va u so'ralmaydi
  const pages = useQueryClient().getQueryData<PageDto[]>(['pages', page.workspaceId]);
  const isListed = pages?.some(({ id }) => id === page.id) ?? false;
  const role = useWorkspaceRole(page.workspaceId, isListed);
  if (!isListed || page.trashedAt) return false;
  const parent = pages?.find(({ id }) => id === page.parentId);
  return parent ? can(parent, 'content') : role !== undefined && role !== 'guest';
}
