'use client';

import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { useUiStore } from '@/lib/ui-store';
import { toggleSidebar } from './sidebar-toggle';
import { useIsMobile } from './use-is-mobile';

const PANEL =
  'bg-sidebar text-sidebar-foreground border-sidebar-border flex h-full flex-col gap-2 border-r p-2';

/** Keng ekranda kontent yonidagi ustun, telefonda esa kontent ustida ochiladigan panel. */
export function SidebarFrame({ children }: { children: ReactNode }) {
  const isMobile = useIsMobile();
  const { sidebarOpen, closeSidebar } = useUiStore();
  if (!isMobile)
    return (
      sidebarOpen && (
        <aside aria-label="Sidebar" className={`${PANEL} w-[270px] shrink-0 max-sm:hidden`}>
          {children}
        </aside>
      )
    );
  return (
    <Dialog.Root open={sidebarOpen} onOpenChange={toggleSidebar}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-20 bg-black/30" />
        <Dialog.Content
          aria-describedby={undefined}
          className={`${PANEL} fixed inset-y-0 left-0 z-20 w-72 shadow-xl outline-none`}
          onClick={(e) => {
            // Ochiq sahifaning havolasi manzilni o'zgartirmaydi, lekin panel baribir yopilishi kerak
            if ((e.target as Element).closest('a')) closeSidebar();
          }}
        >
          <Dialog.Title className="sr-only">Sidebar</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
