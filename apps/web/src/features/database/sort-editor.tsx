'use client';

import type { Sort } from '@nova/shared';
import { Plus, X } from 'lucide-react';
import { SelectField } from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { useDatabaseContext } from './database-context';
import { PropertyPicker } from './property-picker';
import { TITLE_PROPERTY } from './rows';

/** Tartib muhim: keyingi saralash oldingisida teng chiqqan qatorlarga qo'llanadi. */
export function SortEditor({ onEmpty }: { onEmpty?: () => void }) {
  const { properties, view, actions } = useDatabaseContext();
  const { sorts } = view;
  const columns = [TITLE_PROPERTY, ...properties];
  const isUsed = (id: string) => sorts.some((s) => s.propertyId === id);
  const setSorts = (next: Sort[]) => {
    actions.configureView({ sorts: next });
    if (next.length === 0) onEmpty?.();
  };
  const update = (index: number, changes: Partial<Sort>) =>
    setSorts(sorts.map((sort, i) => (i === index ? { ...sort, ...changes } : sort)));

  return (
    <div className="space-y-1.5">
      {sorts.map((sort, index) => (
        <div key={sort.propertyId} className="flex gap-1.5">
          <SelectField
            label="Sort by"
            className="flex-1"
            value={sort.propertyId}
            options={columns
              .filter(({ id }) => id === sort.propertyId || !isUsed(id))
              .map(({ id, name }) => [id, name] as const)}
            onValueChange={(propertyId) => update(index, { propertyId })}
          />
          <SelectField
            label="Direction"
            value={sort.direction}
            options={[
              ['ascending', 'Ascending'],
              ['descending', 'Descending'],
            ]}
            onValueChange={(direction) => update(index, { direction })}
          />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Delete sort"
            onClick={() => setSorts(sorts.filter((_, i) => i !== index))}
          >
            <X />
          </Button>
        </div>
      ))}
      <PropertyPicker
        title="Sort by"
        properties={columns.filter(({ id }) => !isUsed(id))}
        onPick={({ id }) => setSorts([...sorts, { propertyId: id, direction: 'ascending' }])}
      >
        <Button variant="ghost" className="text-muted-foreground w-full justify-start">
          <Plus /> Add sort
        </Button>
      </PropertyPicker>
    </div>
  );
}
