'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useDatabaseContext } from '../database-context';
import { PropertyIcon } from '../property-types';

export function PropertyVisibility() {
  const { properties, view, actions } = useDatabaseContext();
  if (properties.length === 0) {
    return <p className="text-muted-foreground px-2 py-3 text-sm">No properties yet</p>;
  }
  return (
    <ul className="max-h-80 overflow-y-auto">
      {properties.map(({ id, name, type }) => {
        const hidden = view.hidden.includes(id);
        const Icon = hidden ? EyeOff : Eye;
        return (
          <li key={id}>
            <button
              type="button"
              aria-pressed={!hidden}
              className="hover:bg-accent flex h-7 w-full items-center gap-2 rounded-md px-2 text-sm"
              onClick={() =>
                actions.configureView({
                  hidden: hidden ? view.hidden.filter((h) => h !== id) : [...view.hidden, id],
                })
              }
            >
              <PropertyIcon type={type} />
              <span className="truncate">{name}</span>
              <Icon className={hidden ? 'ml-auto size-4 opacity-40' : 'ml-auto size-4'} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
