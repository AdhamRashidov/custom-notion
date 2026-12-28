'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  CODE_LENGTH,
  CODE_RESEND_SECONDS,
  type EmailInput,
  emailSchema,
  type PasswordLoginInput,
  passwordLoginSchema,
  type VerifyCodeInput,
  verifyCodeSchema,
} from '@nova/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { APP_NAME } from '@/lib/config';
import { AuthShell, Field, FormError, SubmitButton, TextButton } from './auth-shell';
import { GoogleLogo } from './google-logo';
import {
  useAuthStart,
  usePasswordLogin,
  useProviders,
  useSendCode,
  useVerifyCode,
} from './use-auth';

type Step = { name: 'email' } | { name: 'password' } | { name: 'code'; reset: boolean };

const COPY = {
  login: {
    title: 'Welcome back.',
    subtitle: `Log in to your ${APP_NAME} account`,
    question: 'New here?',
    link: 'Create an account',
    href: '/signup',
  },
  signup: {
    title: 'Your workspace starts here.',
    subtitle: `Create your ${APP_NAME} account`,
    question: 'Already have an account?',
    link: 'Log in',
    href: '/login',
  },
} as const;

type Props = { mode: keyof typeof COPY; googleFailed?: boolean };

/** Notion kabi: avval email, keyin hisobga qarab parol yoki emailga yuborilgan kod. */
export function SignInFlow({ mode, googleFailed }: Props) {
  const copy = COPY[mode];
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<Step>({ name: 'email' });
  const editEmail = () => setStep({ name: 'email' });

  return (
    <AuthShell title={copy.title} subtitle={copy.subtitle}>
      {step.name === 'email' && (
        <>
          <GoogleSection failed={googleFailed} />
          <EmailStep
            initial={email}
            onDone={(value, next) => {
              setEmail(value);
              setStep(next === 'password' ? { name: 'password' } : { name: 'code', reset: false });
            }}
          />
        </>
      )}
      {step.name === 'password' && (
        <PasswordStep
          email={email}
          onEditEmail={editEmail}
          onCodeSent={(reset) => setStep({ name: 'code', reset })}
        />
      )}
      {step.name === 'code' && (
        <CodeStep email={email} reset={step.reset} onEditEmail={editEmail} />
      )}
      <p className="text-muted-foreground text-sm">
        {copy.question}{' '}
        <Link className="text-primary hover:underline" href={copy.href}>
          {copy.link}
        </Link>
      </p>
    </AuthShell>
  );
}

function GoogleSection({ failed }: { failed?: boolean }) {
  const { data } = useProviders();
  if (!data?.google) return null;
  return (
    <>
      <Button asChild variant="outline" className="h-9 text-sm">
        {/* API'ga to'liq o'tish kerak: u Google'ga yo'naltiradi */}
        {}
        <a href="/api/v1/auth/google">
          <GoogleLogo /> Continue with Google
        </a>
      </Button>
      {failed && <FormError message="Google sign-in didn't finish. Try again or use your email." />}
      <hr />
    </>
  );
}

function EmailStep({
  initial,
  onDone,
}: {
  initial: string;
  onDone: (email: string, next: 'password' | 'code') => void;
}) {
  const start = useAuthStart();
  const { register, handleSubmit, formState } = useForm<EmailInput>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: initial },
  });
  const submit = handleSubmit((input) =>
    start.mutate(input, { onSuccess: ({ next }) => onDone(input.email, next) }),
  );
  return (
    <form noValidate onSubmit={submit} className="grid gap-3">
      <Field
        id="email"
        type="email"
        label="Email"
        placeholder="Enter your email address…"
        autoComplete="email"
        autoFocus
        error={formState.errors.email?.message}
        {...register('email')}
      />
      <FormError message={start.error?.message} />
      <SubmitButton disabled={start.isPending}>Continue</SubmitButton>
    </form>
  );
}

function EmailSummary({ email, onEdit }: { email: string; onEdit: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="truncate">{email}</span>
      <TextButton onClick={onEdit}>Change</TextButton>
    </div>
  );
}

type PasswordStepProps = {
  email: string;
  onEditEmail: () => void;
  onCodeSent: (reset: boolean) => void;
};

function PasswordStep({ email, onEditEmail, onCodeSent }: PasswordStepProps) {
  const router = useRouter();
  const login = usePasswordLogin();
  const sendCode = useSendCode();
  const { register, handleSubmit, formState } = useForm<PasswordLoginInput>({
    resolver: zodResolver(passwordLoginSchema),
    defaultValues: { email, password: '' },
  });
  const emailCode = (reset: boolean) =>
    sendCode.mutate({ email }, { onSuccess: () => onCodeSent(reset) });
  return (
    <form
      noValidate
      onSubmit={handleSubmit((input) =>
        login.mutate(input, { onSuccess: () => router.replace('/') }),
      )}
      className="grid gap-3"
    >
      <EmailSummary email={email} onEdit={onEditEmail} />
      {/* Parol menejerlari parolni qaysi hisobga saqlashni shundan biladi */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <Field
        id="password"
        type="password"
        label="Password"
        placeholder="Enter your password…"
        autoComplete="current-password"
        autoFocus
        error={formState.errors.password?.message}
        {...register('password')}
      />
      <FormError message={login.error?.message ?? sendCode.error?.message} />
      <SubmitButton disabled={login.isPending}>Continue with password</SubmitButton>
      <div className="flex justify-between">
        <TextButton disabled={sendCode.isPending} onClick={() => emailCode(true)}>
          Forgot password?
        </TextButton>
        <TextButton disabled={sendCode.isPending} onClick={() => emailCode(false)}>
          Email me a code
        </TextButton>
      </div>
    </form>
  );
}

type CodeStepProps = { email: string; reset: boolean; onEditEmail: () => void };

function CodeStep({ email, reset, onEditEmail }: CodeStepProps) {
  const router = useRouter();
  const verify = useVerifyCode();
  const { register, handleSubmit, formState } = useForm<VerifyCodeInput>({
    resolver: zodResolver(verifyCodeSchema),
    defaultValues: { email, code: '' },
  });
  const submit = handleSubmit((input) => {
    if (verify.isPending) return;
    verify.mutate(input, { onSuccess: () => router.replace(reset ? '/reset-password' : '/') });
  });
  return (
    <form noValidate onSubmit={submit} className="grid gap-3">
      <EmailSummary email={email} onEdit={onEditEmail} />
      <Field
        id="code"
        label="Verification code"
        hint="We sent a code to your inbox."
        placeholder="Paste the 6-digit code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={CODE_LENGTH}
        autoFocus
        error={formState.errors.code?.message}
        {...register('code', {
          onChange: (e: { target: { value: string } }) => {
            if (e.target.value.length === CODE_LENGTH) void submit();
          },
        })}
      />
      <FormError message={verify.error?.message} />
      <SubmitButton disabled={verify.isPending}>Continue</SubmitButton>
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
