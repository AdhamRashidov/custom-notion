'use client';

import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { useSaveContentOnExit } from '@/features/editor/use-page-content';
import { useSaveOnExit } from '@/features/pages/use-pages';
import { Sidebar } from '@/features/sidebar/sidebar';
import { useIsMobile } from '@/features/sidebar/use-is-mobile';
import { useUiStore } from '@/lib/ui-store';

export function WorkspaceShell({
  workspaceId,
  children,
}: {
  workspaceId: string;
  children: ReactNode;
}) {
  const setLastWorkspace = useUiStore((s) => s.setLastWorkspace);
  useEffect(() => setLastWorkspace(workspaceId), [workspaceId, setLastWorkspace]);
  const closeSidebar = useUiStore((s) => s.closeSidebar);
  const isMobile = useIsMobile();
  const pathname = usePathname();
  useSaveOnExit();
  useSaveContentOnExit();
  // Telefonda sidebar kontent ustida ochiladi: sahifa tanlangach yopiladi
  useEffect(() => {
    if (isMobile) closeSidebar();
  }, [pathname, isMobile, closeSidebar]);
  return (
    <div className="relative flex h-svh overflow-hidden">
      <Sidebar key={workspaceId} workspaceId={workspaceId} />
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
