'use client';

import type { Filter, Property } from '@nova/shared';
import { ArrowUpDown, ChevronDown, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from './database-context';
import { formatLocal, RELATIVE_DATES } from './dates';
import { FilterEditor } from './filter-editor';
import { needsValue, OPERATORS } from './operators';
import { ME, type People } from './people';
import { PropertyPicker } from './property-picker';
import { PropertyIcon } from './property-types';
import { isActive } from './query';
import { findProperty, isPeople, TITLE_PROPERTY } from './rows';
import { SortEditor } from './sort-editor';

const CHIP = 'h-6 rounded-full px-2 font-normal';

/** Saralash bitta oynada; filtrlarda esa har birining o'z `id` si bor. */
export const SORT_CHIP = 'sort';

type Props = {
  /** Ochiq oyna: `SORT_CHIP` yoki filtr id'si */
  openChip: string | null;
  onOpenChip: (id: string | null) => void;
  onAddFilter: (property: Property) => void;
};

/** Qo'llangan saralash va filtrlar. Ular bo'lmasa ko'rinmaydi. */
export function FilterBar({ openChip, onOpenChip, onAddFilter }: Props) {
  const { properties, view, people, actions } = useDatabaseContext();
  const { filters, sorts } = view;
  if (filters.length === 0 && sorts.length === 0) return null;
  const setFilters = (next: Filter[]) => actions.configureView({ filters: next });

  return (
    <div className="flex flex-wrap items-center gap-1.5 py-2">
      {sorts.length > 0 && (
        <Popover
          open={openChip === SORT_CHIP}
          onOpenChange={(open) => onOpenChip(open ? SORT_CHIP : null)}
        >
          <PopoverTrigger asChild>
            <Button variant="outline" className={cn(CHIP, 'text-primary')}>
              <ArrowUpDown />
              {sorts.length === 1
                ? findProperty(properties, sorts[0]!.propertyId)?.name
                : `${sorts.length} sorts`}
              <ChevronDown />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80">
            <SortEditor onEmpty={() => onOpenChip(null)} />
          </PopoverContent>
        </Popover>
      )}
      {filters.map((filter) => {
        const property = findProperty(properties, filter.propertyId);
        if (!property) return null;
        return (
          <Popover
            key={filter.id}
            open={openChip === filter.id}
            onOpenChange={(open) => onOpenChip(open ? filter.id : null)}
          >
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(CHIP, 'max-w-64', isActive(filter) && 'text-primary')}
              >
                <PropertyIcon type={property.type} />
                <span className="truncate">{describeFilter(filter, property, people.nameOf)}</span>
                <ChevronDown />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 p-0">
              <FilterEditor
                filter={filter}
                property={property}
                onChange={(next) => setFilters(filters.map((f) => (f.id === next.id ? next : f)))}
                onRemove={() => setFilters(filters.filter((f) => f.id !== filter.id))}
              />
            </PopoverContent>
          </Popover>
        );
      })}
      <PropertyPicker
        title="Filter by"
        properties={[TITLE_PROPERTY, ...properties]}
        onPick={onAddFilter}
      >
        <Button variant="ghost" className={cn(CHIP, 'text-muted-foreground')}>
          <Plus /> Filter
        </Button>
      </PropertyPicker>
    </div>
  );
}

function describeFilter(filter: Filter, property: Property, nameOf: People['nameOf']): string {
  const { name, type, options } = property;
  if (!isActive(filter)) return name;
  const { operator, value } = filter;
  const label = OPERATORS[type].find(([o]) => o === operator)?.[1] ?? '';
  if (!needsValue(operator)) return `${name}: ${label}`;
  if (typeof value === 'boolean') return `${name}: ${value ? 'Checked' : 'Unchecked'}`;
  const describe = (item: string) => {
    if (isPeople(property)) return item === ME ? 'Me' : nameOf(item);
    return (
      options.find((o) => o.id === item)?.name ??
      RELATIVE_DATES.find(([id]) => id === item)?.[1] ??
      (type === 'date' || type.endsWith('_time') ? formatLocal(item, property) : item)
    );
  };
  const text = [value]
    .flat()
    .map(String)
    .map(describe)
    .join(operator === 'is_between' ? ' – ' : ', ');
  return operator === 'is_relative' ? `${name}: ${text}` : `${name}: ${label} ${text}`;
}
