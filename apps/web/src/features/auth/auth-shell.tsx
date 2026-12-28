import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useHydrated } from '@/hooks/use-hydrated';
import { APP_NAME } from '@/lib/config';

type ShellProps = { title: ReactNode; subtitle?: string; children: ReactNode };

export function AuthShell({ title, subtitle, children }: ShellProps) {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-[400px] flex-col px-5 pt-[10vh] pb-16">
      <div aria-hidden className="mb-7 flex justify-center">
        <span className="bg-foreground text-background grid size-8 place-items-center rounded-lg text-lg font-bold">
          {APP_NAME.charAt(0)}
        </span>
      </div>
      <div className="mb-[30px] text-center text-[22px] leading-[26px] font-semibold">
        <h1 className="flex justify-center">{title}</h1>
        <p className="text-muted-foreground/80">{subtitle}</p>
      </div>
      <div className="flex flex-col gap-[30px]">{children}</div>
    </main>
  );
}

export function AuthSkeleton() {
  return (
    <AuthShell title={<Skeleton className="h-7 w-3/4" />}>
      <div aria-busy className="grid gap-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </AuthShell>
  );
}

/**
 * JS yuklanmasidan bosilsa brauzer formani o'zi yuborib, parolni URL'ga yozib qo'yadi.
 * Tugma o'chiq turganda Enter ham formani yubormaydi.
 */
export function SubmitButton({ disabled, ...props }: ComponentProps<typeof Button>) {
  const hydrated = useHydrated();
  return (
    <Button
      type="submit"
      className="h-10 w-full rounded-[8px] text-sm"
      disabled={!hydrated || disabled}
      {...props}
    />
  );
}

/** Parol menejerlari parolni qaysi hisobga saqlashni shundan biladi. */
export function HiddenUsername({ email }: { email?: string }) {
  return <input type="email" autoComplete="username" value={email ?? ''} readOnly hidden />;
}

export function TextButton(props: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className="text-muted-foreground hover:text-foreground text-sm underline-offset-2 hover:underline disabled:opacity-60"
      {...props}
    />
  );
}
