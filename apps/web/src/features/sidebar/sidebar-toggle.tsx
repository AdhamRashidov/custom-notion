'use client';

import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import { flushSync } from 'react-dom';
import { Button } from '@/components/ui/button';
import { useUiStore } from '@/lib/ui-store';

const TOGGLE_ID = 'sidebar-toggle';

/** Bosilgan tugma sidebar bilan birga yo'qolsa, fokus uning o'rniga chiqqan tugmaga o'tadi. */
export function toggleSidebar() {
  flushSync(() => useUiStore.getState().toggleSidebar());
  if (document.activeElement === document.body) document.getElementById(TOGGLE_ID)?.focus();
}

export function CloseSidebarButton() {
  return (
    <Button
      id={TOGGLE_ID}
      variant="ghost"
      size="icon"
      aria-label="Close sidebar"
      onClick={toggleSidebar}
    >
      <ChevronsLeft />
    </Button>
  );
}

export function OpenSidebarButton({ className }: { className?: string }) {
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  if (sidebarOpen) return null;
  return (
    <Button
      id={TOGGLE_ID}
      variant="ghost"
      size="icon"
      aria-label="Open sidebar"
      className={className}
      onClick={toggleSidebar}
    >
      <ChevronsRight />
    </Button>
  );
}
