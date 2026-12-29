import { PersonAvatar } from '@/features/live/person-avatar';
import { usePersonName } from './database-context';

/** Odamning belgisi va ismi. */
export function PersonPill({ id, name }: { id: string; name: string }) {
  return (
    <span className="inline-flex h-5 max-w-full items-center gap-1.5 text-sm whitespace-nowrap">
      <PersonAvatar person={{ userId: id, name }} className="size-5 shrink-0 ring-0" />
      <span className="truncate">{name}</span>
    </span>
  );
}

export function PeopleList({ ids }: { ids: string[] }) {
  const nameOf = usePersonName();
  return ids.map((id) => <PersonPill key={id} id={id} name={nameOf(id)} />);
}
