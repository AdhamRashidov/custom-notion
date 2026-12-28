'use client';

import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { Sidebar } from '@/features/sidebar/sidebar';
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
  const pathname = usePathname();
  // Telefonda sidebar kontent ustida ochiladi: sahifa tanlangach yopiladi
  useEffect(() => {
    if (window.matchMedia('(max-width: 639px)').matches) closeSidebar();
  }, [pathname, closeSidebar]);
  return (
    <div className="relative flex h-svh overflow-hidden">
      <Sidebar key={workspaceId} workspaceId={workspaceId} />
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
