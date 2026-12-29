'use client';

import { type PersonHere } from '@nova/shared';
import { blockElement } from './block-element';
import { PersonAvatar } from './person-avatar';
import { useOthersHere } from './use-page-room';

const MAX_SHOWN = 4;

/** Bir odamning bir nechta oynasidan yozayotgani tanlanadi, u bo'lmasa oxirgi ochilgani. */
function onePerUser(people: PersonHere[]): PersonHere[] {
  const byUser = new Map<string, PersonHere>();
  for (const person of people) {
    if (byUser.get(person.userId)?.place?.isCursor && !person.place?.isCursor) continue;
    byUser.set(person.userId, person);
  }
  return [...byUser.values()];
}

/** Sahifani hozir ochib turganlar. Bosilsa, o'sha odam turgan blokka olib boradi. */
export function PeopleHere({ pageId }: { pageId: string }) {
  const people = onePerUser(useOthersHere(pageId));
  if (people.length === 0) return null;
  const shown = people.slice(0, MAX_SHOWN);
  const hidden = people.slice(MAX_SHOWN);
  const goTo = ({ place }: PersonHere) => {
    if (place)
      blockElement(pageId, place.blockId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  return (
    <ul aria-label="People on this page" className="mr-1 flex shrink-0 -space-x-1.5">
      {shown.map((person) => (
        <li key={person.userId}>
          <button
            title={`${person.name} is here`}
            aria-label={`Go to ${person.name}`}
            onClick={() => goTo(person)}
          >
            <PersonAvatar person={person} className="size-6" />
          </button>
        </li>
      ))}
      {hidden.length > 0 && (
        <li
          title={hidden.map(({ name }) => name).join(', ')}
          className="bg-muted text-muted-foreground ring-background grid size-6 place-items-center rounded-full text-xs ring-2"
        >
          +{hidden.length}
        </li>
      )}
    </ul>
  );
}
