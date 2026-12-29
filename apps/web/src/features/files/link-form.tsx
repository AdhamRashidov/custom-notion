'use client';

import { webUrlSchema } from '@nova/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Props = { placeholder: string; submitLabel: string; onSubmit: (url: string) => void };

/** Tashqi rasm yoki video manzili. */
export function LinkForm({ placeholder, submitLabel, onSubmit }: Props) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      noValidate
      className="flex flex-col gap-2 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        const link = webUrlSchema.safeParse(url.trim());
        if (link.success) onSubmit(link.data);
        else setError(link.error.issues[0]!.message);
      }}
    >
      <Input
        autoFocus
        type="url"
        aria-label={placeholder}
        aria-invalid={error !== null}
        placeholder={placeholder}
        value={url}
        onChange={(event) => {
          setUrl(event.target.value);
          setError(null);
        }}
      />
      {error && (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
      <Button type="submit" className="mx-auto w-full max-w-72">
        {submitLabel}
      </Button>
    </form>
  );
}
