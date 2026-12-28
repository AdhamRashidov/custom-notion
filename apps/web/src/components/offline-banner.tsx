'use client';

import { onlineManager } from '@tanstack/react-query';
import { CloudOff } from 'lucide-react';
import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => onlineManager.subscribe(onChange);

export function OfflineBanner() {
  const online = useSyncExternalStore(
    subscribe,
    () => onlineManager.isOnline(),
    () => true,
  );
  if (online) return null;
  return (
    <p
      role="status"
      className="bg-foreground text-background pointer-events-none fixed top-2 left-1/2 z-50 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-2 rounded-md px-3 py-1.5 text-xs shadow-md"
    >
      <CloudOff aria-hidden className="size-3.5 shrink-0" />
      You&apos;re offline. Changes will sync when you&apos;re back online.
    </p>
  );
}
