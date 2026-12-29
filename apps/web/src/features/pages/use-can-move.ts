import type { PageDto } from '@nova/shared';
import { useWorkspaceRole } from '@/features/workspaces/use-workspaces';
import { can } from './page-permissions';

/** Ko'chirish huquqlarni ham almashtiradi: to'liq huquqli a'zo qila oladi, mehmon emas. */
export function useCanMove(page: PageDto): boolean {
  const hasFullAccess = can(page, 'full');
  // Havola orqali kirgan odam ro'yxatni so'ramaydi: 401 uni login'ga olib ketardi
  const role = useWorkspaceRole(page.workspaceId, hasFullAccess);
  return hasFullAccess && role !== undefined && role !== 'guest';
}
