'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type SetPasswordInput, setPasswordSchema } from '@nova/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Field, FormError } from '@/components/form';
import { ApiError } from '@/lib/api-client';
import { AuthShell, HiddenUsername, SubmitButton, TextButton } from './auth-shell';
import { CodeStep } from './code-step';
import { useMe, useSendCode, useSetPassword } from './use-auth';

/** Email kodi bilan kirgandan keyin 15 daqiqa davomida eski parolsiz ishlaydi. */
export function ResetPasswordForm({ next }: { next: string }) {
  const router = useRouter();
  const { data: me } = useMe();
  const [confirming, setConfirming] = useState(false);
  const leave = () => router.replace(next);
  return (
    <AuthShell title="Choose a new password." subtitle="Other devices will be logged out">
      {me && confirming ? (
        <CodeStep
          email={me.email}
          header={<p className="truncate text-sm">{me.email}</p>}
          onDone={() => setConfirming(false)}
        />
      ) : (
        <NewPasswordStep email={me?.email} onCodeSent={() => setConfirming(true)} onSaved={leave} />
      )}
      <div>
        <TextButton onClick={leave}>Keep my current password</TextButton>
      </div>
    </AuthShell>
  );
}

type NewPasswordStepProps = { email?: string; onCodeSent: () => void; onSaved: () => void };

function NewPasswordStep({ email, onCodeSent, onSaved }: NewPasswordStepProps) {
  const setPassword = useSetPassword();
  const sendCode = useSendCode();
  const { register, handleSubmit, formState } = useForm<SetPasswordInput>({
    resolver: zodResolver(setPasswordSchema),
  });
  const submit = handleSubmit((input) =>
    setPassword.mutate(input, {
      onSuccess: () => {
        toast('Password updated');
        onSaved();
      },
    }),
  );
  const { error } = setPassword;
  // Sessiya email kodi bilan yaqinda ochilmagan: API eski parolni so'raydi
  const codeExpired = error instanceof ApiError && error.code === 'RULE_VIOLATION';
  return (
    <form noValidate onSubmit={submit} className="grid gap-3">
      <HiddenUsername email={email} />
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
      <FormError
        message={codeExpired ? 'Confirm your email again to change your password.' : error?.message}
      />
      <FormError message={sendCode.error?.message} />
      {codeExpired && email ? (
        <SubmitButton
          type="button"
          disabled={sendCode.isPending}
          onClick={() => sendCode.mutate({ email }, { onSuccess: onCodeSent })}
        >
          Email me a new code
        </SubmitButton>
      ) : (
        <SubmitButton disabled={setPassword.isPending}>Save password</SubmitButton>
      )}
    </form>
  );
}
