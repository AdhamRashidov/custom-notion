'use client';

import {
  OPTION_COLORS,
  type Property,
  type PropertyOption,
  type PropertyValue,
  type StatusGroup,
} from '@nova/shared';
import { Check, MoreHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { useDatabaseContext } from './database-context';
import { OptionEditor } from './option-editor';
import { OptionPill } from './option-pill';

export const STATUS_GROUP_LABELS: [group: StatusGroup, label: string][] = [
  ['todo', 'To-do'],
  ['in_progress', 'In progress'],
  ['complete', 'Complete'],
];

type Props = {
  property: Property;
  value: PropertyValue | undefined;
  onChange: (value: PropertyValue | null) => void;
  onClose: () => void;
};

/** Select, Multi-select va Status uchun: tanlash, qidirish, yangisini yaratish va tahrirlash. */
export function OptionPicker({ property, value, onChange, onClose }: Props) {
  const { actions, canEdit } = useDatabaseContext();
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const { options, type } = property;
  const chosen = options.filter((o) => [value].flat().includes(o.id));
  const name = search.trim();
  const exists = options.some((o) => o.name.toLowerCase() === name.toLowerCase());

  const pick = (id: string) => {
    if (type !== 'multi_select') {
      onChange(id);
      return onClose();
    }
    const ids = chosen.map((o) => o.id);
    const next = ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id];
    onChange(next.length ? next : null);
    setSearch('');
  };
  const create = () => {
    const color = OPTION_COLORS[options.length % OPTION_COLORS.length]!;
    const group = type === 'status' ? ('todo' as const) : undefined;
    const option = { id: crypto.randomUUID(), name, color, group };
    actions.addOption(property.id, option);
    pick(option.id);
  };

  const editing = options.find((o) => o.id === editingId);
  if (editing) {
    return <OptionEditor property={property} option={editing} onBack={() => setEditingId(null)} />;
  }

  const groups: [label: string, options: PropertyOption[]][] =
    type === 'status'
      ? STATUS_GROUP_LABELS.map(([group, label]) => [
          label,
          options.filter((o) => (o.group ?? 'todo') === group),
        ])
      : [[canEdit ? 'Select an option or create one' : 'Select an option', options]];

  return (
    <Command
      filter={(_id, query, [label = ''] = []) =>
        Number(label.toLowerCase().includes(query.trim().toLowerCase()))
      }
    >
      {chosen.length > 0 && type !== 'status' && (
        <div className="flex flex-wrap gap-1.5 px-2 pt-2">
          {chosen.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-label={`Remove ${option.name}`}
              className="flex max-w-full items-center gap-0.5"
              onClick={() => (type === 'multi_select' ? pick(option.id) : onChange(null))}
            >
              <OptionPill option={option} />
              <X className="size-3 shrink-0 opacity-60" />
            </button>
          ))}
        </div>
      )}
      <CommandInput
        autoFocus
        maxLength={80}
        placeholder="Search for an option…"
        value={search}
        onValueChange={setSearch}
      />
      <CommandList>
        {!(name && canEdit) && (
          <CommandEmpty>
            {canEdit ? 'No options yet. Type to create one.' : 'No options'}
          </CommandEmpty>
        )}
        {groups.map(
          ([label, items]) =>
            items.length > 0 && (
              <CommandGroup key={label} heading={label}>
                {items.map((option) => (
                  <CommandItem
                    key={option.id}
                    value={option.id}
                    keywords={[option.name]}
                    className="group/option [&>svg:last-child]:hidden"
                    onSelect={() => pick(option.id)}
                  >
                    <OptionPill option={option} />
                    <span className="flex-1" />
                    {chosen.includes(option) && <Check aria-label="Selected" />}
                    {canEdit && (
                      <button
                        type="button"
                        aria-label={`Edit ${option.name}`}
                        className="hover:bg-accent rounded-sm p-0.5 opacity-0 group-hover/option:opacity-100 group-data-[selected=true]/option:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                        onClick={(event) => {
                          event.stopPropagation();
                          setEditingId(option.id);
                        }}
                      >
                        <MoreHorizontal />
                      </button>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            ),
        )}
        {canEdit && name && !exists && (
          <CommandGroup forceMount>
            <CommandItem forceMount value="create" onSelect={create}>
              Create <strong className="truncate">{name}</strong>
            </CommandItem>
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  );
}
