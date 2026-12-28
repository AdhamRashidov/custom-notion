'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type SetPasswordInput, setPasswordSchema } from '@nova/shared';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { AuthShell, Field, FormError, SubmitButton, TextButton } from './auth-shell';
import { useSetPassword } from './use-auth';

/** Email kodi bilan kirgandan keyin 15 daqiqa davomida eski parolsiz ishlaydi. */
export function ResetPasswordForm() {
  const router = useRouter();
  const setPassword = useSetPassword();
  const { register, handleSubmit, formState } = useForm<SetPasswordInput>({
    resolver: zodResolver(setPasswordSchema),
  });
  const submit = handleSubmit((input) =>
    setPassword.mutate(input, {
      onSuccess: () => {
        toast('Password updated');
        router.replace('/');
      },
    }),
  );
  return (
    <AuthShell title="Choose a new password." subtitle="Other devices will be logged out">
      <form noValidate onSubmit={submit} className="grid gap-3">
        <Field
          id="newPassword"
          type="password"
          label="New password"
          hint="At least 8 characters."
          autoComplete="new-password"
          autoFocus
          error={formState.errors.newPassword?.message}
          {...register('newPassword')}
        />
        <FormError message={setPassword.error?.message} />
        <SubmitButton disabled={setPassword.isPending}>Save password</SubmitButton>
        <div>
          <TextButton onClick={() => router.replace('/')}>Keep my current password</TextButton>
        </div>
      </form>
    </AuthShell>
  );
}
