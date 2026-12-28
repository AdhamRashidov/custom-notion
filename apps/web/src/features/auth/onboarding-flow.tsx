'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type OnboardingInput,
  onboardingSchema,
  type UseCase,
  type UserDto,
  workspaceNameSchema,
} from '@nova/shared';
import { Briefcase, GraduationCap, House } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { ErrorState } from '@/components/error-state';
import { Field, FormError } from '@/components/form';
import { workspaceHref } from '@/lib/routes';
import { AuthShell, AuthSkeleton, SubmitButton, TextButton } from './auth-shell';
import { useLogout, useMe, useOnboard } from './use-auth';

const USE_CASE_OPTIONS = [
  {
    value: 'work',
    icon: Briefcase,
    title: 'For work',
    text: 'Track projects, goals and meeting notes',
  },
  {
    value: 'personal',
    icon: House,
    title: 'For personal life',
    text: 'Write, plan and keep things in order',
  },
  {
    value: 'school',
    icon: GraduationCap,
    title: 'For school',
    text: 'Keep notes, research and tasks together',
  },
] satisfies { value: UseCase; icon: unknown; title: string; text: string }[];

const HEADINGS = {
  profile: { title: 'Create a profile', subtitle: 'This is how you’ll appear' },
  useCase: { title: 'How do you want to use it?', subtitle: 'Tell us what you’re planning' },
  workspace: { title: 'Name your workspace', subtitle: 'Your pages will live here' },
};
type Step = keyof typeof HEADINGS;

/** `next`: taklif havolasi orqali kelgan odam profilini to'ldirgach o'sha yerga qaytadi. */
export function OnboardingFlow({ next }: { next: string }) {
  const router = useRouter();
  const { data: me, error, refetch } = useMe();
  // Faqat allaqachon sozlangan hisob bilan kirilganda; yakunlashdagi o'tishni forma o'zi bajaradi
  useEffect(() => {
    if (me?.onboarded) router.replace(next);
  }, [me?.onboarded, next, router]);
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  return me && !me.onboarded ? <OnboardingForm me={me} next={next} /> : <AuthSkeleton />;
}

/** 80 belgilik ism qo'shimcha bilan workspace nomi chegarasidan oshib ketadi. */
function suggestWorkspaceName(name: string): string {
  const suggestion = `${name}'s Space`;
  return workspaceNameSchema.safeParse(suggestion).success ? suggestion : name;
}

function OnboardingForm({ me, next }: { me: UserDto; next: string }) {
  const onboard = useOnboard();
  const logout = useLogout();
  const [step, setStep] = useState<Step>('profile');
  const { register, handleSubmit, trigger, getValues, setValue, clearErrors, formState } =
    useForm<OnboardingInput>({
      resolver: zodResolver(onboardingSchema),
      defaultValues: { name: me.name, workspaceName: '' },
    });
  const { errors } = formState;

  const submitProfile = async () => {
    if (await trigger(['name', 'password'])) setStep('useCase');
  };
  const chooseUseCase = (value: UseCase) => {
    setValue('useCase', value);
    if (!getValues('workspaceName'))
      setValue('workspaceName', suggestWorkspaceName(getValues('name').trim()));
    setStep('workspace');
  };
  const finish = handleSubmit((input) =>
    onboard.mutate(input, {
      // To'liq yuklash: `me` va workspace'lar yangi holatdan boshlanadi
      onSuccess: (workspace) =>
        window.location.replace(next === '/' ? workspaceHref(workspace.id) : next),
    }),
  );

  return (
    <AuthShell {...HEADINGS[step]}>
      {step === 'profile' && (
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submitProfile();
          }}
        >
          <Field
            id="name"
            label="Name"
            placeholder="e.g. Ada Lovelace"
            autoComplete="name"
            autoFocus
            error={errors.name?.message}
            {...register('name', { onChange: () => clearErrors('name') })}
          />
          {!me.hasPassword && (
            <Field
              id="password"
              type="password"
              label="Password (optional)"
              hint="Without one, we’ll email you a code each time you log in."
              autoComplete="new-password"
              error={errors.password?.message}
              {...register('password', {
                setValueAs: (v?: string) => v || undefined,
                onChange: () => clearErrors('password'),
              })}
            />
          )}
          <SubmitButton>Continue</SubmitButton>
        </form>
      )}
      {step === 'useCase' && (
        <div className="grid gap-2">
          {USE_CASE_OPTIONS.map(({ value, icon: Icon, title, text }) => (
            <button
              key={value}
              type="button"
              onClick={() => chooseUseCase(value)}
              className="hover:bg-accent focus-visible:ring-ring flex items-center gap-3 rounded-lg border p-3 text-left outline-none focus-visible:ring-2"
            >
              <Icon
                aria-hidden
                className="text-muted-foreground size-6 shrink-0"
                strokeWidth={1.5}
              />
              <span>
                <span className="block text-sm font-medium">{title}</span>
                <span className="text-muted-foreground block text-xs">{text}</span>
              </span>
            </button>
          ))}
          <div className="mt-2">
            <TextButton onClick={() => setStep('profile')}>Back</TextButton>
          </div>
        </div>
      )}
      {step === 'workspace' && (
        <form noValidate onSubmit={finish} className="grid gap-4">
          <Field
            id="workspaceName"
            label="Workspace name"
            autoFocus
            error={errors.workspaceName?.message}
            {...register('workspaceName')}
          />
          <FormError message={onboard.error?.message} />
          <SubmitButton disabled={onboard.isPending || onboard.isSuccess}>Get started</SubmitButton>
          <div>
            <TextButton onClick={() => setStep('useCase')}>Back</TextButton>
          </div>
        </form>
      )}
      <p className="text-muted-foreground text-xs">
        Signed in as {me.email}.{' '}
        <button type="button" className="underline" onClick={() => logout.mutate('current')}>
          Use another account
        </button>
      </p>
    </AuthShell>
  );
}
