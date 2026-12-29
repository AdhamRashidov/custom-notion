'use client';

import { useParams, usePathname } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { AuthSkeleton } from '@/features/auth/auth-shell';
import { useMe } from '@/features/auth/use-auth';
import { useLiveUpdates } from '@/features/live/use-live-updates';
import { useKeepUnsentOnExit } from '@/features/live/use-page-room';
import { useSaveOnExit } from '@/features/pages/use-pages';
import { SharedPage } from '@/features/sharing/shared-page';
import { Sidebar } from '@/features/sidebar/sidebar';
import { useIsMobile } from '@/features/sidebar/use-is-mobile';
import { useWorkspaceAccess } from './use-workspace-access';
import { useUiStore } from '@/lib/ui-store';

export function WorkspaceShell({
  workspaceId,
  children,
}: {
  workspaceId: string;
  children: ReactNode;
}) {
  const setLastWorkspace = useUiStore((s) => s.setLastWorkspace);
  const closeSidebar = useUiStore((s) => s.closeSidebar);
  const isMobile = useIsMobile();
  const pathname = usePathname();
  const access = useWorkspaceAccess(workspaceId);
  const { pageId } = useParams<{ pageId?: string }>();
  // Begona workspace "oxirgi ochilgan" bo'lib qolmaydi
  useEffect(() => {
    if (access === 'member') setLastWorkspace(workspaceId);
  }, [access, workspaceId, setLastWorkspace]);
  useSaveOnExit();
  useKeepUnsentOnExit();
  useLiveUpdates({ userId: useMe().data?.id, workspaceId });
  // Telefonda sidebar kontent ustida ochiladi: sahifa tanlangach yopiladi
  useEffect(() => {
    if (isMobile) closeSidebar();
  }, [pathname, isMobile, closeSidebar]);
  if (access === 'pending') return <AuthSkeleton />;
  if (access === 'visitor' && pageId) return <SharedPage pageId={pageId} isSignedIn />;
  return (
    <div className="relative flex h-svh overflow-hidden">
      <Sidebar key={workspaceId} workspaceId={workspaceId} />
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
