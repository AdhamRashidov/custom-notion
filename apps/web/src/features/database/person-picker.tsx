'use client';

import type { PersonDto, PropertyValue } from '@nova/shared';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '@/components/error-state';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Skeleton } from '@/components/ui/skeleton';
import { byKeyword, ChosenInput } from './chosen-input';
import { useDatabaseContext, usePersonName } from './database-context';
import { ME } from './people';
import { PersonPill } from './person-pill';
import { useAssignablePeople } from './use-people';
import { useToggle } from './use-toggle';

const SEARCH = 'Search for a person…';

type Props = {
  /** Kimlar tanlanishi shu sahifaga bog'liq */
  pageId: string;
  chosen: string[];
  /** Filtrda: har kimga o'zini bildiradigan "Me" */
  withMe?: boolean;
  onChange: (ids: string[], people: PersonDto[]) => void;
};

/** Bir yoki bir nechta odamni tanlash; workspace'dan ketganini faqat olib tashlab bo'ladi. */
export function PersonPicker({ pageId, chosen, withMe = false, onChange }: Props) {
  const [search, setSearch] = useState('');
  const { data, error, refetch } = useAssignablePeople(pageId);
  const { people: context } = useDatabaseContext();
  const personName = usePersonName();
  const people = data ?? [];
  const nameOf = (id: string) =>
    id === ME ? 'Me' : (people.find((p) => p.id === id)?.name ?? personName(id));

  const change = useToggle(chosen, (ids) => onChange(ids, people));
  const toggle = (id: string) => {
    change(id);
    setSearch('');
  };
  const item = (id: string) => {
    const name = nameOf(id);
    const label = id !== ME && id === context.me ? `${name} (you)` : name;
    return (
      <CommandItem
        key={id}
        value={id}
        keywords={[label]}
        className="[&>svg:last-child]:hidden"
        onSelect={() => toggle(id)}
      >
        <PersonPill id={id} name={label} />
        <span className="flex-1" />
        {chosen.includes(id) && <Check aria-label="Selected" />}
      </CommandItem>
    );
  };

  return (
    <Command label={SEARCH} filter={byKeyword}>
      <ChosenInput
        chosen={chosen.map((id) => {
          const name = nameOf(id);
          return { id, name, pill: <PersonPill id={id} name={name} /> };
        })}
        onRemove={toggle}
        placeholder={SEARCH}
        search={search}
        onSearch={setSearch}
      />
      {!data && error && <ErrorState error={error} onRetry={() => void refetch()} />}
      {!data && !error && (
        <div aria-busy className="space-y-2 p-3">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      )}
      {data && (
        <CommandList>
          <CommandEmpty>No people found</CommandEmpty>
          <CommandGroup heading="Select as many as you like">
            {withMe && item(ME)}
            {people.map(({ id }) => item(id))}
          </CommandGroup>
        </CommandList>
      )}
    </Command>
  );
}

type EditorProps = {
  pageId: string;
  value: PropertyValue | undefined;
  onChange: (value: string[] | null, people: PersonDto[]) => void;
};

export function PersonEditor({ pageId, value, onChange }: EditorProps) {
  return (
    <PersonPicker
      pageId={pageId}
      chosen={(value ?? []) as string[]}
      onChange={(ids, people) => onChange(ids.length ? ids : null, people)}
    />
  );
}
