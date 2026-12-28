import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAccounts, useMe, useSwitchAccount } from '@/features/auth/use-auth';
import { withNext } from '@/lib/routes';
import { useWorkspaces } from './use-workspaces';

/**
 * Workspace shu brauzerdagi boshqa hisobniki bo'lsa o'shanga o'tadi (xatdagi havola yoki oynani
 * yangilash). Profilini to'ldirmagan odam avval onboarding'ga boradi. `false` = kontent hali yopiq.
 */
export function useWorkspaceAccess(workspaceId: string): boolean {
  const router = useRouter();
  const pathname = usePathname();
  const { data: me } = useMe();
  const { data: workspaces, isFetching } = useWorkspaces();
  const isForeign = !isFetching && workspaces?.every((w) => w.id !== workspaceId) === true;
  const { data: accounts } = useAccounts(isForeign);
  const { mutate: switchAccount } = useSwitchAccount();
  const ownerId = accounts?.find(
    (account) => !account.isCurrent && account.workspaces.some((w) => w.id === workspaceId),
  )?.id;
  const needsProfile = me?.onboarded === false;

  useEffect(() => {
    if (needsProfile) router.replace(withNext('/onboarding', pathname));
    else if (isForeign && ownerId) switchAccount({ accountId: ownerId, path: pathname });
  }, [needsProfile, isForeign, ownerId, pathname, router, switchAccount]);

  return !needsProfile;
}
