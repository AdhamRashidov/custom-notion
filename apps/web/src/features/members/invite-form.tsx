'use client';

import { inviteSchema, type WorkspaceRole } from '@nova/shared';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmailsForm } from '@/components/emails-form';
import { SelectField } from '@/components/select-field';
import { ROLES } from './roles';
import { useInvite } from './use-members';

export function InviteForm({ workspaceId }: { workspaceId: string }) {
  const invite = useInvite(workspaceId);
  const [role, setRole] = useState<WorkspaceRole>('member');
  return (
    <EmailsForm
      schema={inviteSchema}
      toInput={(emails) => ({ emails, role })}
      pending={invite.isPending}
      error={invite.error?.message}
      onSubmit={(input, clear) =>
        invite.mutate(input, {
          onSuccess: ({ invited, emailed }) => {
            clear();
            if (invited === 0) toast('They’re already in this workspace');
            else if (emailed) toast(invited === 1 ? 'Invite sent' : `${invited} invites sent`);
            else
              toast.warning(
                'Invited, but the email couldn’t be sent. Share the invite link instead',
              );
          },
        })
      }
    >
      <SelectField label="Role" value={role} options={ROLES} onValueChange={setRole} />
    </EmailsForm>
  );
}
