'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type WorkspaceDto, type WorkspaceInput, workspaceInputSchema } from '@nova/shared';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Field, FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { useMe } from '@/features/auth/use-auth';
import { RemoveMember } from '@/features/members/remove-member';
import { useRenameWorkspace } from '@/features/workspaces/use-workspaces';
import { SettingsSection } from './settings-section';

export function WorkspaceSettings({ workspace }: { workspace: WorkspaceDto }) {
  const { data: me } = useMe();
  const rename = useRenameWorkspace(workspace.id);
  const { register, handleSubmit, reset, formState } = useForm<WorkspaceInput>({
    resolver: zodResolver(workspaceInputSchema),
    defaultValues: { name: workspace.name },
  });
  if (workspace.role !== 'owner') {
    return (
      <>
        <SettingsSection title="Workspace name">
          <p>{workspace.name}</p>
          <p className="text-muted-foreground">Only workspace owners can change it.</p>
        </SettingsSection>
        {workspace.role === 'member' && (
          <SettingsSection title="Your role">
            <p>Member</p>
            <p className="text-muted-foreground">
              You can open the pages in Workspace and the ones shared with you.
            </p>
          </SettingsSection>
        )}
        {workspace.role === 'guest' && me && (
          <SettingsSection title="Your role">
            <p>Guest</p>
            <p className="text-muted-foreground">You see only the pages shared with you.</p>
            <div>
              <RemoveMember
                workspace={workspace}
                member={{ id: me.id, name: me.name ?? '' }}
                isMe
              />
            </div>
          </SettingsSection>
        )}
      </>
    );
  }
  const submit = handleSubmit((input) =>
    rename.mutate(input, {
      onSuccess: ({ name }) => {
        reset({ name });
        toast('Workspace renamed');
      },
    }),
  );
  return (
    <SettingsSection title="Workspace name">
      <form noValidate onSubmit={submit} className="grid gap-3">
        <Field
          id="settings-workspace-name"
          label="Name"
          error={formState.errors.name?.message}
          {...register('name')}
        />
        <FormError message={rename.error?.message} />
        <Button
          type="submit"
          className="justify-self-start"
          disabled={!formState.isDirty || rename.isPending}
        >
          Save
        </Button>
      </form>
    </SettingsSection>
  );
}
