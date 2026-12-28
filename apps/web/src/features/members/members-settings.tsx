'use client';

import type { MemberDto, WorkspaceDto, WorkspaceRole } from '@nova/shared';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ErrorState } from '@/components/error-state';
import { Initial } from '@/components/initial';
import { SelectField } from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useMe } from '@/features/auth/use-auth';
import { SettingsSection } from '@/features/settings/settings-section';
import { InviteForm } from './invite-form';
import { InviteLink } from './invite-link';
import { ROLES } from './roles';
import {
  useCancelInvite,
  useChangeRole,
  useLeaveWorkspace,
  useMembers,
  useRemoveMember,
} from './use-members';

export function MembersSettings({ workspace }: { workspace: WorkspaceDto }) {
  const { data, error, refetch } = useMembers(workspace.id);
  const cancelInvite = useCancelInvite(workspace.id);
  const isOwner = workspace.role === 'owner';
  if (!data && error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton aria-busy className="h-24 w-full" />;
  return (
    <>
      {isOwner && (
        <>
          <SettingsSection title="Invite members">
            <InviteForm workspaceId={workspace.id} />
          </SettingsSection>
          <SettingsSection title="Invite link">
            <InviteLink workspaceId={workspace.id} token={data.inviteToken} />
          </SettingsSection>
        </>
      )}
      <SettingsSection title={`Members (${data.members.length})`}>
        <ul className="divide-y">
          {data.members.map((member) => (
            <MemberRow
              key={member.id}
              member={member}
              workspace={workspace}
              hasInviteLink={data.inviteToken !== null}
            />
          ))}
        </ul>
      </SettingsSection>
      {data.invites.length > 0 && (
        <SettingsSection title={`Pending invites (${data.invites.length})`}>
          <ul className="divide-y">
            {data.invites.map(({ id, email, role }) => (
              <li key={id} className="flex min-h-11 items-center gap-2.5">
                <span className="min-w-0 flex-1 truncate">{email}</span>
                <RoleName role={role} />
                {isOwner && (
                  <Button
                    variant="outline"
                    aria-label={`Cancel the invite for ${email}`}
                    disabled={cancelInvite.isPending}
                    onClick={() => cancelInvite.mutate(id)}
                  >
                    Cancel
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </SettingsSection>
      )}
    </>
  );
}

const RoleName = ({ role }: { role: WorkspaceRole }) => (
  <span className="text-muted-foreground px-1.5">{ROLES.find(([id]) => id === role)?.[1]}</span>
);

type MemberRowProps = { member: MemberDto; workspace: WorkspaceDto; hasInviteLink: boolean };

function MemberRow({ member, workspace, hasInviteLink }: MemberRowProps) {
  const { data: me } = useMe();
  const changeRole = useChangeRole(workspace.id);
  const removal = useRemoveMember(workspace.id);
  const leaving = useLeaveWorkspace(workspace.id);
  const [confirming, setConfirming] = useState(false);
  const isOwner = workspace.role === 'owner';
  const isMe = member.id === me?.id;
  const remove = isMe ? leaving : removal;
  const name = member.name || member.email;

  return (
    <li className="flex min-h-13 flex-wrap items-center gap-2.5 py-1.5">
      <Initial name={name} className="size-7 rounded-full" />
      <span className="min-w-32 flex-1">
        <span className="block truncate font-medium">
          {name}
          {isMe && <span className="text-muted-foreground font-normal"> (you)</span>}
        </span>
        <span className="text-muted-foreground block truncate text-xs">{member.email}</span>
      </span>
      {isOwner ? (
        <SelectField
          label={`Role of ${name}`}
          // Javob kelguncha tanlangan rol ko'rinadi, eskisiga qaytib ketmaydi
          value={changeRole.isPending ? changeRole.variables.role : member.role}
          options={ROLES}
          disabled={changeRole.isPending}
          onValueChange={(role) => changeRole.mutate({ memberId: member.id, role })}
        />
      ) : (
        <RoleName role={member.role} />
      )}
      {(isOwner || isMe) && (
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
          onConfirm={() => remove.mutate(member.id, { onError: () => setConfirming(false) })}
        >
          <Button variant="outline" aria-label={isMe ? 'Leave workspace' : `Remove ${name}`}>
            {isMe ? 'Leave' : 'Remove'}
          </Button>
        </ConfirmDialog>
      )}
    </li>
  );
}
