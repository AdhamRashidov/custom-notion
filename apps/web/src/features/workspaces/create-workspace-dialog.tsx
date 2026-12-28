'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type WorkspaceInput, workspaceInputSchema } from '@nova/shared';
import { useRouter } from 'next/navigation';
import type { ComponentProps } from 'react';
import { useForm } from 'react-hook-form';
import { Field, FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { workspaceHref } from '@/lib/routes';
import { useCreateWorkspace } from './use-workspaces';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
} & Pick<ComponentProps<typeof DialogContent>, 'onCloseAutoFocus'>;

export function CreateWorkspaceDialog({ open, onOpenChange, onCloseAutoFocus }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>Create a workspace</DialogTitle>
          <DialogDescription>
            Pages in one workspace stay separate from the others.
          </DialogDescription>
        </DialogHeader>
        <WorkspaceForm onCreated={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

export function WorkspaceForm({ onCreated }: { onCreated?: () => void }) {
  const router = useRouter();
  const create = useCreateWorkspace();
  const { register, handleSubmit, formState } = useForm<WorkspaceInput>({
    resolver: zodResolver(workspaceInputSchema),
  });
  const submit = handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: (workspace) => {
        onCreated?.();
        router.push(workspaceHref(workspace.id));
      },
    }),
  );
  return (
    <form noValidate onSubmit={submit} className="grid gap-3">
      <Field
        id="workspaceName"
        label="Workspace name"
        error={formState.errors.name?.message}
        {...register('name')}
      />
      <FormError message={create.error?.message} />
      <Button type="submit" disabled={create.isPending} className="justify-self-end">
        Create workspace
      </Button>
    </form>
  );
}
