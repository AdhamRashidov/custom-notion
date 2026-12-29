'use client';

import { X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useUiStore } from '@/lib/ui-store';
import { CreateWorkspaceDialog } from './create-workspace-dialog';
import { useWorkspaces } from './use-workspaces';

/** Mehmonga qayerda ekani aytiladi; o'z workspace'i bo'lmasa, uni ochish ham taklif qilinadi. */
export function GuestBanner({ workspaceId }: { workspaceId: string }) {
  const { data: workspaces = [] } = useWorkspaces();
  const isDismissed = useUiStore((s) => s.dismissedGuestBanners[workspaceId]);
  const dismiss = useUiStore((s) => s.dismissGuestBanner);
  const [creating, setCreating] = useState(false);
  const current = workspaces.find((w) => w.id === workspaceId);
  if (current?.role !== 'guest' || isDismissed) return null;
  const hasOwn = workspaces.some((w) => w.role !== 'guest');
  return (
    <div
      role="status"
      className="bg-muted text-muted-foreground flex shrink-0 items-center gap-3 px-3 py-1.5 text-sm"
    >
      <p className="flex-1 text-center">
        You’re a guest in {current.name}. You see only the pages shared with you.
      </p>
      {!hasOwn && (
        <Button variant="outline" onClick={() => setCreating(true)}>
          Create your own workspace
        </Button>
      )}
      <Button variant="ghost" size="icon" aria-label="Dismiss" onClick={() => dismiss(workspaceId)}>
        <X />
      </Button>
      <CreateWorkspaceDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}
