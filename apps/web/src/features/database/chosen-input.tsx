'use client';

import { Command as CommandPrimitive } from 'cmdk';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

type Props = {
  /** Tanlanganlar; bosilsa olib tashlanadi */
  chosen: { id: string; name: string; pill: ReactNode }[];
  onRemove?: (id: string) => void;
  placeholder: string;
  search: string;
  onSearch: (search: string) => void;
};

/** Tanlash oynasining tepasi: tanlanganlar va qidiruv bitta qatorda. Maydon nomi — `Command` ning `label` i. */
export function ChosenInput({ chosen, onRemove, placeholder, search, onSearch }: Props) {
  return (
    <div className="bg-muted/50 flex min-h-9 flex-wrap items-center gap-1.5 border-b p-2">
      {chosen.map(({ id, name, pill }) =>
        onRemove ? (
          <button
            key={id}
            type="button"
            aria-label={`Remove ${name}`}
            className="flex max-w-full items-center gap-0.5"
            onClick={() => onRemove(id)}
          >
            {pill}
            <X className="size-3 shrink-0 opacity-60" />
          </button>
        ) : (
          <span key={id} className="max-w-full">
            {pill}
          </span>
        ),
      )}
      <CommandPrimitive.Input
        autoFocus
        placeholder={chosen.length === 0 ? placeholder : undefined}
        maxLength={80}
        className="placeholder:text-muted-foreground h-5 min-w-16 flex-1 bg-transparent text-sm outline-none"
        value={search}
        onValueChange={onSearch}
        onKeyDown={(event) => {
          const last = chosen.at(-1);
          if (event.key === 'Backspace' && !search && last) onRemove?.(last.id);
        }}
      />
    </div>
  );
}

/** cmdk elementni `value` (id) bo'yicha taniydi, qidiruv esa ismi bo'yicha. */
export const byKeyword = (_id: string, query: string, [name = '']: string[] = []) =>
  Number(name.toLowerCase().includes(query.trim().toLowerCase()));
