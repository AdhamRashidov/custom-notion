'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type EmailInput,
  emailSchema,
  type PasswordLoginInput,
  passwordLoginSchema,
  type UserDto,
} from '@nova/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Field, FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { APP_NAME } from '@/lib/config';
import { rememberNext } from '@/lib/pending-next';
import { withNext } from '@/lib/routes';
import { AuthShell, HiddenUsername, SubmitButton, TextButton } from './auth-shell';
import { CodeStep } from './code-step';
import { GoogleLogo } from './google-logo';
import { useAuthStart, usePasswordLogin, useProviders, useSendCode } from './use-auth';

type Step = { name: 'email' } | { name: 'password' } | { name: 'code'; reset: boolean };

const COPY = {
  login: {
    title: 'Your workspace.',
    subtitle: `Log in to your ${APP_NAME} account`,
    question: 'New user?',
    link: 'Sign up',
    href: '/signup',
  },
  signup: {
    title: 'Your workspace.',
    subtitle: `Create your ${APP_NAME} account`,
    question: 'Already have an account?',
    link: 'Log in',
    href: '/login',
  },
} as const;

type Props = {
  mode: keyof typeof COPY;
  next: string;
  /** Ochiq hisob yoniga ikkinchisi qo'shilyapti */
  adding?: boolean;
  googleFailed?: boolean;
};

/** Notion kabi: avval email, keyin hisobga qarab parol yoki emailga yuborilgan kod. */
export function SignInFlow({ mode, next, adding, googleFailed }: Props) {
  const router = useRouter();
  const copy = COPY[mode];
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<Step>({ name: 'email' });
  const editEmail = () => setStep({ name: 'email' });
  const enter = (user: UserDto) =>
    router.replace(user.onboarded ? next : withNext('/onboarding', next));

  return (
    <AuthShell title={copy.title} subtitle={adding ? 'Add another account' : copy.subtitle}>
      {step.name === 'email' && (
        <>
          <EmailStep
            initial={email}
            onDone={(value, method) => {
              setEmail(value);
              setStep(
                method === 'password' ? { name: 'password' } : { name: 'code', reset: false },
              );
            }}
          />
          <GoogleSection next={next} failed={googleFailed} />
        </>
      )}
      {step.name === 'password' && (
        <PasswordStep
          email={email}
          onEditEmail={editEmail}
          onDone={enter}
          onCodeSent={(reset) => setStep({ name: 'code', reset })}
        />
      )}
      {step.name === 'code' && (
        <CodeStep
          email={email}
          header={<EmailSummary email={email} onEdit={editEmail} />}
          onDone={step.reset ? () => router.replace(withNext('/reset-password', next)) : enter}
        />
      )}
      <p className="text-muted-foreground text-center text-sm">
        {adding ? 'Changed your mind?' : copy.question}{' '}
        <Link
          className="hover:text-foreground underline underline-offset-2"
          href={adding ? '/' : withNext(copy.href, next)}
        >
          {adding ? 'Go back' : copy.link}
        </Link>
      </p>
    </AuthShell>
  );
}

function GoogleSection({ next, failed }: { next: string; failed?: boolean }) {
  const { data } = useProviders();
  if (!data?.google) return null;
  return (
    <>
      <div className="text-muted-foreground before:bg-border after:bg-border flex items-center gap-3 text-sm before:h-px before:flex-1 after:h-px after:flex-1">
        or continue with
      </div>
      <Button asChild variant="outline" className="h-18 flex-col gap-1.5 rounded-[8px] text-sm">
        {/* API'ga to'liq o'tish kerak: u Google'ga yo'naltiradi */}
        <a href="/api/v1/auth/google" onClick={() => rememberNext(next)}>
          <GoogleLogo /> Google
        </a>
      </Button>
      {failed && <FormError message="Google sign-in didn't finish. Try again or use your email." />}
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
  onDone: (user: UserDto) => void;
  onCodeSent: (reset: boolean) => void;
};

function PasswordStep({ email, onEditEmail, onDone, onCodeSent }: PasswordStepProps) {
  const login = usePasswordLogin();
  const sendCode = useSendCode();
  const { register, handleSubmit, formState } = useForm<PasswordLoginInput>({
    resolver: zodResolver(passwordLoginSchema),
    defaultValues: { email, password: '' },
  });
  // Xato faqat oxirgi amalniki bo'lsin
  const emailCode = (reset: boolean) => {
    login.reset();
    sendCode.mutate({ email }, { onSuccess: () => onCodeSent(reset) });
  };
  const submit = handleSubmit((input) => {
    sendCode.reset();
    login.mutate(input, { onSuccess: onDone });
  });
  return (
    <form noValidate onSubmit={submit} className="grid gap-3">
      <EmailSummary email={email} onEdit={onEditEmail} />
      <HiddenUsername email={email} />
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
