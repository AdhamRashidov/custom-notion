import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useHydrated } from '@/hooks/use-hydrated';
import { APP_NAME } from '@/lib/config';

type ShellProps = { title: ReactNode; subtitle?: string; children: ReactNode };

export function AuthShell({ title, subtitle, children }: ShellProps) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex items-center gap-2 px-5 py-4 text-sm font-semibold">
        <span
          aria-hidden
          className="bg-foreground text-background grid size-6 place-items-center rounded-md"
        >
          {APP_NAME.charAt(0)}
        </span>
        {APP_NAME}
      </header>
      <main className="mx-auto flex w-full max-w-90 flex-1 flex-col justify-center gap-6 px-5 pt-6 pb-28">
        <div className="text-[22px] leading-[1.25] font-semibold">
          <h1>{title}</h1>
          <p className="text-muted-foreground">{subtitle}</p>
        </div>
        {children}
      </main>
    </div>
  );
}

export function AuthSkeleton() {
  return (
    <AuthShell title={<Skeleton className="h-7 w-3/4" />}>
      <div aria-busy className="grid gap-3">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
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
      className="h-9 w-full text-sm"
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
