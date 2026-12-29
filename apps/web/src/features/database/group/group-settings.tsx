'use client';

import { isGroupable, type Property } from '@nova/shared';
import { Check, Eye, EyeOff, GripVertical, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from '../database-context';
import { PropertyIcon } from '../property-types';
import { SettingsRow, SubPanel, SwitchRow } from '../settings/controls';
import { useDrag } from '../use-drag';
import { useLimit } from '../use-limit';
import { LoadMore } from '../load-more';
import { type Group, moveKey } from './group';
import { GroupLabel } from './group-label';
import { useGroups } from './use-groups';

/** Guruhlanmagan ko'rinishda avval ustun tanlanadi. */
export function GroupSettings({ onBack }: { onBack: () => void }) {
  const { rows, view, actions } = useDatabaseContext();
  const { property, all } = useGroups(rows);
  const [isPicking, setIsPicking] = useState(false);
  if (!property || isPicking) {
    return (
      <SubPanel title="Group by" onBack={property ? () => setIsPicking(false) : onBack}>
        <GroupByPicker current={property?.id ?? null} onPicked={() => setIsPicking(false)} />
      </SubPanel>
    );
  }
  return (
    <SubPanel title="Group" onBack={onBack}>
      <SettingsRow label="Group by" value={property.name} onClick={() => setIsPicking(true)} />
      <SwitchRow
        label="Hide empty groups"
        checked={view.hideEmptyGroups}
        onChange={(hideEmptyGroups) => actions.configureView({ hideEmptyGroups })}
      />
      <GroupList groups={all} property={property} />
      {view.layout !== 'board' && (
        <Button
          variant="ghost"
          className="w-full justify-start text-sm font-normal"
          onClick={() => actions.configureView({ groupBy: null })}
        >
          <Trash2 /> Remove grouping
        </Button>
      )}
    </SubPanel>
  );
}

type PickerProps = { current: string | null; onPicked: () => void };

function GroupByPicker({ current, onPicked }: PickerProps) {
  const { properties, view, actions } = useDatabaseContext();
  const isBoard = view.layout === 'board';
  const pick = (groupBy: string | null) => {
    // Bo'sh ustunlar Board'da kerak: karta o'shalarga ko'chiriladi
    const isFirst = view.groupBy === null && !isBoard;
    actions.configureView({ groupBy, ...(isFirst && { hideEmptyGroups: true }) });
    onPicked();
  };
  return (
    <Command>
      <CommandInput autoFocus placeholder="Search for a property…" />
      <CommandList>
        <CommandEmpty>No results</CommandEmpty>
        <CommandGroup>
          {!isBoard && (
            <CommandItem value="none" keywords={['None']} onSelect={() => pick(null)}>
              None {current === null && <Check aria-label="Selected" className="ml-auto" />}
            </CommandItem>
          )}
          {properties
            .filter(({ type }) => isGroupable(type))
            .map(({ id, name, type }) => (
              <CommandItem key={id} value={id} keywords={[name]} onSelect={() => pick(id)}>
                <PropertyIcon type={type} />
                <span className="truncate">{name}</span>
                {current === id && <Check aria-label="Selected" className="ml-auto" />}
              </CommandItem>
            ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

const GROUPS_AT_ONCE = 50;

function GroupList({ groups, property }: { groups: Group[]; property: Property }) {
  const { view, actions } = useDatabaseContext();
  const { hiddenGroups } = view;
  const keys = groups.map(({ key }) => key);
  const isHidden = ({ key }: Group) => hiddenGroups.includes(key);
  const ordered = [...groups.filter((g) => !isHidden(g)), ...groups.filter(isHidden)];
  const { shown, rest, loadMore } = useLimit(ordered, GROUPS_AT_ONCE);
  const isAllHidden = groups.every(isHidden);
  const drag = useDrag({
    onDrop: ({ id: moved }, { id, after }) => {
      if (id === null || id === moved) return;
      const others = keys.filter((key) => key !== moved);
      const afterId = after ? id : (others[others.indexOf(id) - 1] ?? null);
      actions.configureView({ groupOrder: moveKey(keys, moved, afterId) });
    },
  });
  return (
    <>
      <div className="flex items-center px-2 pt-2 text-xs">
        <h3 className="text-muted-foreground font-medium">Groups</h3>
        <button
          type="button"
          className="text-link ml-auto hover:underline"
          onClick={() =>
            actions.configureView({ hiddenGroups: isAllHidden ? [] : keys.slice(0, 500) })
          }
        >
          {isAllHidden ? 'Show all' : 'Hide all'}
        </button>
      </div>
      <ul className="max-h-72 overflow-y-auto" {...drag.groupProps('')}>
        {shown.map((group) => {
          const hidden = isHidden(group);
          const Icon = hidden ? EyeOff : Eye;
          const item = { group: '', id: group.key };
          const marker = drag.markerOf(item);
          return (
            <li
              key={group.key}
              className={cn(
                'flex h-8 items-center gap-1.5 rounded-md px-1',
                marker === 'before' && 'shadow-[inset_0_2px_var(--primary)]',
                marker === 'after' && 'shadow-[inset_0_-2px_var(--primary)]',
              )}
              {...drag.itemProps(item)}
              {...drag.dropProps(item)}
            >
              <GripVertical className="text-muted-foreground size-4 shrink-0 cursor-grab opacity-60" />
              <span className={cn('min-w-0 flex-1', hidden && 'opacity-40')}>
                <GroupLabel group={group} property={property} />
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-pressed={!hidden}
                aria-label={`Show ${group.label}`}
                onClick={() =>
                  actions.configureView({
                    hiddenGroups: hidden
                      ? hiddenGroups.filter((key) => key !== group.key)
                      : [...hiddenGroups, group.key],
                  })
                }
              >
                <Icon className={cn('size-4', hidden && 'opacity-40')} />
              </Button>
            </li>
          );
        })}
      </ul>
      <LoadMore rest={rest} onClick={loadMore} className="rounded-md" />
    </>
  );
}
