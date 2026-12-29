'use client';

import { Button } from '@/components/ui/button';
import { copyLink } from '@/lib/copy-link';
import { inviteHref } from '@/lib/routes';
import { useSetInviteLink } from './use-members';

export function InviteLink({ workspaceId, token }: { workspaceId: string; token: string | null }) {
  const setLink = useSetInviteLink(workspaceId);
  if (!token) {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="text-muted-foreground">Let anyone with a link join as a member.</p>
        <Button variant="outline" disabled={setLink.isPending} onClick={() => setLink.mutate(true)}>
          Create link
        </Button>
      </div>
    );
  }
  return (
    <div className="grid gap-2">
      <p className="text-muted-foreground">
        Anyone with this link can join as a member. A new link stops the old one from working.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void copyLink(inviteHref(token))}>Copy link</Button>
        <Button variant="outline" disabled={setLink.isPending} onClick={() => setLink.mutate(true)}>
          Generate new link
        </Button>
        <Button
          variant="outline"
          disabled={setLink.isPending}
          onClick={() => setLink.mutate(false)}
        >
          Turn off
        </Button>
      </div>
    </div>
  );
}
