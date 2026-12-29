'use client';

import type { MemberDto, MemberRole, WorkspaceDto } from '@nova/shared';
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
import { RemoveMember } from './remove-member';
import { MEMBER_ROLES, roleLabel } from './roles';
import { useCancelInvite, useChangeRole, useMembers } from './use-members';

export function MembersSettings({ workspace }: { workspace: WorkspaceDto }) {
  const { data, error, refetch } = useMembers(workspace.id);
  const cancelInvite = useCancelInvite(workspace.id);
  const isOwner = workspace.role === 'owner';
  if (!data && error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton aria-busy className="h-24 w-full" />;
  const members = data.members.filter(({ role }) => role !== 'guest');
  const guests = data.members.filter(({ role }) => role === 'guest');
  const rowsOf = (people: MemberDto[]) => (
    <ul className="divide-y">
      {people.map((member) => (
        <MemberRow
          key={member.id}
          member={member}
          workspace={workspace}
          hasInviteLink={data.inviteToken !== null}
        />
      ))}
    </ul>
  );
  return (
    <>
      {isOwner && (
        <>
          <SettingsSection title="Invite members">
            <p className="text-muted-foreground">
              Members can open every page in Workspace. To share only one page, use Share on that
              page instead.
            </p>
            <InviteForm workspaceId={workspace.id} />
          </SettingsSection>
          <SettingsSection title="Invite link">
            <InviteLink workspaceId={workspace.id} token={data.inviteToken} />
          </SettingsSection>
        </>
      )}
      <SettingsSection title={`Members (${members.length})`}>{rowsOf(members)}</SettingsSection>
      {guests.length > 0 && (
        <SettingsSection title={`Guests (${guests.length})`}>
          <p className="text-muted-foreground">Guests see only the pages shared with them.</p>
          {rowsOf(guests)}
        </SettingsSection>
      )}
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

const RoleName = ({ role }: { role: MemberRole }) => (
  <span className="text-muted-foreground px-1.5">{roleLabel(role)}</span>
);

type MemberRowProps = { member: MemberDto; workspace: WorkspaceDto; hasInviteLink: boolean };

function MemberRow({ member, workspace, hasInviteLink }: MemberRowProps) {
  const { data: me } = useMe();
  const changeRole = useChangeRole(workspace.id);
  const isOwner = workspace.role === 'owner';
  const isMe = member.id === me?.id;
  const { role } = member;
  const name = member.name || member.email;
  const [demoting, setDemoting] = useState(false);
  const setRole = (next: MemberRole) => changeRole.mutate({ memberId: member.id, role: next });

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
      {isOwner && (
        <SelectField
          label={`Role of ${name}`}
          // Javob kelguncha tanlangan rol ko'rinadi, eskisiga qaytib ketmaydi
          value={changeRole.isPending ? changeRole.variables.role : role}
          options={MEMBER_ROLES}
          disabled={changeRole.isPending}
          onValueChange={(next) => (next === 'guest' ? setDemoting(true) : setRole(next))}
        />
      )}
      <ConfirmDialog
        open={demoting}
        onOpenChange={setDemoting}
        title={`Make ${name} a guest?`}
        description="They’ll see only the pages shared with them by name. Pages that only they manage will also open to a workspace owner."
        confirmLabel="Make guest"
        onConfirm={() => {
          setDemoting(false);
          setRole('guest');
        }}
      />
      {!isOwner && <RoleName role={role} />}
      {(isOwner || isMe) && (
        <RemoveMember
          workspace={workspace}
          member={{ id: member.id, name }}
          isMe={isMe}
          hasInviteLink={hasInviteLink}
        />
      )}
    </li>
  );
}
