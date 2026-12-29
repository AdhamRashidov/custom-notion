'use client';

import { type FormEvent, type ReactNode, useState } from 'react';
import type { ZodType } from 'zod';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Props<T> = {
  schema: ZodType<T>;
  /** Emaillar yoniga tanlangan rol yoki huquqni qo'shadi */
  toInput: (emails: string[]) => unknown;
  onSubmit: (input: T, clear: () => void) => void;
  pending: boolean;
  error?: string;
  /** Rol yoki huquq tanlagich */
  children: ReactNode;
};

/** Bir nechta odamni taklif qilish: email'lar vergul, bo'shliq yoki yangi qator bilan ajratiladi. */
export function EmailsForm<T>({ schema, toInput, onSubmit, pending, error, children }: Props<T>) {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string>();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = schema.safeParse(toInput(text.split(/[\s,;]+/).filter(Boolean)));
    setProblem(parsed.error?.issues[0]?.message);
    if (parsed.success) onSubmit(parsed.data, () => setText(''));
  };

  return (
    <form noValidate onSubmit={submit} className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="Emails"
          placeholder="Emails, separated by commas"
          className="min-w-40 flex-1"
          value={text}
          aria-invalid={Boolean(problem)}
          onChange={(event) => {
            setText(event.target.value);
            setProblem(undefined);
          }}
        />
        {children}
        <Button type="submit" disabled={pending}>
          Invite
        </Button>
      </div>
      <FormError message={problem ?? error} />
    </form>
  );
}
