import { zodResolver } from '@hookform/resolvers/zod';
import {
  CODE_LENGTH,
  CODE_RESEND_SECONDS,
  type UserDto,
  type VerifyCodeInput,
  verifyCodeSchema,
} from '@nova/shared';
import { type ChangeEvent, type ReactNode, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Field, FormError } from '@/components/form';
import { SubmitButton, TextButton } from './auth-shell';
import { useSendCode, useVerifyCode } from './use-auth';

type Props = { email: string; header: ReactNode; onDone: (user: UserDto) => void };

/** Emailga yuborilgan kodni tekshiradi; to'g'ri kod yangi sessiya ochadi. */
export function CodeStep({ email, header, onDone }: Props) {
  const verify = useVerifyCode();
  const { register, handleSubmit, setValue, formState } = useForm<VerifyCodeInput>({
    resolver: zodResolver(verifyCodeSchema),
    defaultValues: { email, code: '' },
  });
  const busy = verify.isPending || verify.isSuccess;
  const submit = handleSubmit((input) => {
    if (!busy) verify.mutate(input, { onSuccess: onDone });
  });
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const code = e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setValue('code', code);
    // Ortiqcha belgi yozilganda aynan shu kod qayta yuborilmasin
    if (code.length === CODE_LENGTH && code !== verify.variables?.code) void submit();
  };
  return (
    <form noValidate onSubmit={submit} className="grid gap-3">
      {header}
      <Field
        id="code"
        label="Verification code"
        hint="We sent a code to your inbox."
        placeholder="Paste the 6-digit code"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        error={formState.errors.code?.message}
        {...register('code', { onChange })}
      />
      <FormError message={verify.error?.message} />
      <SubmitButton disabled={busy}>Continue</SubmitButton>
      <ResendButton email={email} />
    </form>
  );
}

function ResendButton({ email }: { email: string }) {
  const sendCode = useSendCode();
  const [seconds, setSeconds] = useState(CODE_RESEND_SECONDS);
  const waiting = seconds > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setSeconds((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [waiting]);
  return (
    <div className="grid justify-items-start gap-1">
      <TextButton
        disabled={waiting || sendCode.isPending}
        onClick={() =>
          sendCode.mutate({ email }, { onSuccess: () => setSeconds(CODE_RESEND_SECONDS) })
        }
      >
        {waiting ? `Resend in ${seconds}s` : 'Resend code'}
      </TextButton>
      <FormError message={sendCode.error?.message} />
    </div>
  );
}
