'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type WorkspaceInput, workspaceInputSchema } from '@nova/shared';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useCreateWorkspace } from './use-workspaces';

type Props = { open: boolean; onOpenChange: (open: boolean) => void };

export function CreateWorkspaceDialog({ open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a workspace</DialogTitle>
          <DialogDescription>
            Pages in one workspace stay separate from the others.
          </DialogDescription>
        </DialogHeader>
        <WorkspaceForm onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function WorkspaceForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const create = useCreateWorkspace();
  const { register, handleSubmit, formState } = useForm<WorkspaceInput>({
    resolver: zodResolver(workspaceInputSchema),
  });
  const error = formState.errors.name?.message;
  const submit = handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: (workspace) => {
        onDone();
        router.push(`/w/${workspace.id}`);
      },
    }),
  );
  return (
    <form noValidate onSubmit={submit} className="grid gap-3">
      <Input
        aria-label="Workspace name"
        placeholder="Workspace name"
        aria-invalid={Boolean(error)}
        {...register('name')}
      />
      {error && <p className="text-destructive text-xs">{error}</p>}
      <Button type="submit" disabled={create.isPending} className="justify-self-end">
        Create workspace
      </Button>
    </form>
  );
}
