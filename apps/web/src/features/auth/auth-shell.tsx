import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { APP_NAME } from '@/lib/config';

type ShellProps = { title: string; subtitle: string; children: ReactNode };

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

type FieldProps = ComponentProps<typeof Input> & {
  id: string;
  label: string;
  hint?: string;
  error?: string;
};

export function Field({ id, label, hint, error, ...input }: FieldProps) {
  const note = error ?? hint;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        className="h-9 px-2.5 text-sm md:text-sm"
        aria-invalid={Boolean(error)}
        aria-describedby={note ? `${id}-note` : undefined}
        {...input}
      />
      {note && (
        <p
          id={`${id}-note`}
          role={error ? 'alert' : undefined}
          className={error ? 'text-destructive text-xs' : 'text-muted-foreground text-xs'}
        >
          {note}
        </p>
      )}
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-destructive text-sm">
      {message}
    </p>
  );
}

export function SubmitButton(props: ComponentProps<typeof Button>) {
  return <Button type="submit" className="h-9 w-full text-sm" {...props} />;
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
