'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type SetPasswordInput,
  setPasswordSchema,
  type UpdateProfileInput,
  updateProfileSchema,
  type UserDto,
} from '@nova/shared';
import type { ComponentProps, ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Field, FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { HiddenUsername } from './auth-shell';
import { deviceName } from './device-name';
import {
  useMe,
  useRevokeSessions,
  useSessions,
  useSetPassword,
  useUpdateProfile,
} from './use-auth';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
} & Pick<ComponentProps<typeof DialogContent>, 'onCloseAutoFocus'>;

export function AccountDialog({ open, onOpenChange, onCloseAutoFocus }: Props) {
  const { data: me } = useMe();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[85svh] overflow-y-auto sm:max-w-lg"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle>My account</DialogTitle>
          <DialogDescription>{me?.email}</DialogDescription>
        </DialogHeader>
        {me && (
          <div className="divide-y">
            <Section title="Profile">
              <ProfileForm me={me} />
            </Section>
            <Section title={me.hasPassword ? 'Change password' : 'Set a password'}>
              {/* key: parol o'rnatilgach forma yangi holatda boshlanadi */}
              <PasswordForm key={String(me.hasPassword)} me={me} />
            </Section>
            <Section title="Devices">
              <Devices />
            </Section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-3 py-5 first:pt-1 last:pb-0">
      <h3 className="text-sm font-medium">{title}</h3>
      {children}
    </section>
  );
}

function ProfileForm({ me }: { me: UserDto }) {
  const update = useUpdateProfile();
  const { register, handleSubmit, reset, formState } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name: me.name },
  });
  const submit = handleSubmit((input) =>
    update.mutate(input, {
      onSuccess: ({ name }) => {
        reset({ name });
        toast('Name updated');
      },
    }),
  );
  return (
    <form noValidate onSubmit={submit} className="grid gap-3">
      <Field
        id="account-name"
        label="Name"
        autoComplete="name"
        error={formState.errors.name?.message}
        {...register('name')}
      />
      <Button
        type="submit"
        className="justify-self-start"
        disabled={!formState.isDirty || update.isPending}
      >
        Save name
      </Button>
    </form>
  );
}

function PasswordForm({ me }: { me: UserDto }) {
  const setPassword = useSetPassword();
  const { register, handleSubmit, reset, formState } = useForm<SetPasswordInput>({
    resolver: zodResolver(setPasswordSchema),
  });
  const submit = handleSubmit((input) =>
    setPassword.mutate(input, {
      onSuccess: () => {
        reset();
        toast('Password saved. Other devices were logged out');
      },
    }),
  );
  return (
    <form noValidate onSubmit={submit} className="grid gap-3">
      <HiddenUsername email={me.email} />
      {me.hasPassword && (
        <Field
          id="currentPassword"
          type="password"
          label="Current password"
          hint="Not needed within 15 minutes of logging in with an email code."
          autoComplete="current-password"
          {...register('currentPassword')}
        />
      )}
      <Field
        id="account-newPassword"
        type="password"
        label="New password"
        hint="At least 8 characters."
        autoComplete="new-password"
        error={formState.errors.newPassword?.message}
        {...register('newPassword')}
      />
      <FormError message={setPassword.error?.message} />
      <Button type="submit" className="justify-self-start" disabled={setPassword.isPending}>
        {me.hasPassword ? 'Change password' : 'Set password'}
      </Button>
    </form>
  );
}

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

function Devices() {
  const { data: sessions, error, refetch } = useSessions();
  const revoke = useRevokeSessions();
  if (error) {
    return (
      <div className="flex items-center gap-3">
        <FormError message={error.message} />
        <Button variant="outline" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (!sessions) return <Skeleton className="h-10 w-full" />;
  return (
    <>
      <ul className="grid gap-3">
        {sessions.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0">
              <span className="block truncate">{deviceName(s.userAgent)}</span>
              <span className="text-muted-foreground block text-xs">
                {s.isCurrent ? 'This device' : dateFormat.format(new Date(s.lastActiveAt))}
              </span>
            </span>
            {!s.isCurrent && (
              <Button
                variant="outline"
                disabled={revoke.isPending}
                onClick={() => revoke.mutate(s.id)}
              >
                Log out
              </Button>
            )}
          </li>
        ))}
      </ul>
      {sessions.length > 1 && (
        <Button
          variant="outline"
          className="justify-self-start"
          disabled={revoke.isPending}
          onClick={() => revoke.mutate(undefined)}
        >
          Log out of all other devices
        </Button>
      )}
    </>
  );
}
