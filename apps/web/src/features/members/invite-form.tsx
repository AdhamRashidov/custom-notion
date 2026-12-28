'use client';

import { inviteSchema, type WorkspaceRole } from '@nova/shared';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { FormError } from '@/components/form';
import { SelectField } from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ROLES } from './roles';
import { useInvite } from './use-members';

/** Bir nechta email vergul, bo'shliq yoki yangi qator bilan ajratiladi. */
export function InviteForm({ workspaceId }: { workspaceId: string }) {
  const invite = useInvite(workspaceId);
  const [text, setText] = useState('');
  const [role, setRole] = useState<WorkspaceRole>('member');
  const [problem, setProblem] = useState<string>();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const emails = text.split(/[\s,;]+/).filter(Boolean);
    const parsed = inviteSchema.safeParse({ emails, role });
    setProblem(parsed.error?.issues[0]?.message);
    if (!parsed.success) return;
    invite.mutate(parsed.data, {
      onSuccess: ({ invited, emailed }) => {
        setText('');
        if (invited === 0) toast('They’re already in this workspace');
        else if (emailed) toast(invited === 1 ? 'Invite sent' : `${invited} invites sent`);
        else
          toast.warning('Invited, but the email couldn’t be sent. Share the invite link instead');
      },
    });
  };

  return (
    <form noValidate onSubmit={submit} className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="Emails"
          placeholder="Emails, separated by commas"
          className="min-w-40 flex-1"
          value={text}
          aria-invalid={Boolean(problem)}
          onChange={(event) => {
            setText(event.target.value);
            setProblem(undefined);
          }}
        />
        <SelectField label="Role" value={role} options={ROLES} onValueChange={setRole} />
        <Button type="submit" disabled={invite.isPending}>
          Invite
        </Button>
      </div>
      <FormError message={problem ?? invite.error?.message} />
    </form>
  );
}
