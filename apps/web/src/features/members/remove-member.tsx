'use client';

import type { WorkspaceDto } from '@nova/shared';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { useLeaveWorkspace, useRemoveMember } from './use-members';

type Props = {
  workspace: WorkspaceDto;
  member: { id: string; name: string };
  isMe: boolean;
  hasInviteLink?: boolean;
};

/** Boshqani chiqarish yoki o'zi chiqib ketish. */
export function RemoveMember({ workspace, member, isMe, hasInviteLink }: Props) {
  const removal = useRemoveMember(workspace.id);
  const leaving = useLeaveWorkspace(workspace.id);
  const [confirming, setConfirming] = useState(false);
  const remove = isMe ? leaving : removal;
  const { id, name } = member;
  return (
    <ConfirmDialog
      open={confirming}
      onOpenChange={setConfirming}
      title={isMe ? `Leave ${workspace.name}?` : `Remove ${name}?`}
      description={
        isMe
          ? 'You’ll lose access to its pages until someone invites you again.'
          : `They’ll lose access to every page in ${workspace.name}. Pages they created stay.${hasInviteLink ? ' They can still rejoin with the invite link: generate a new one to stop that.' : ''}`
      }
      confirmLabel={isMe ? 'Leave workspace' : 'Remove'}
      pending={remove.isPending}
      onConfirm={() => remove.mutate(id, { onError: () => setConfirming(false) })}
    >
      <Button variant="outline" aria-label={isMe ? 'Leave workspace' : `Remove ${name}`}>
        {isMe ? 'Leave' : 'Remove'}
      </Button>
    </ConfirmDialog>
  );
}
