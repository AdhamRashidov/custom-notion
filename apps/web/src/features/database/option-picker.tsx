'use client';

import { OPTION_COLORS, type Property, type PropertyValue } from '@nova/shared';
import { Check, MoreHorizontal, SlidersHorizontal } from 'lucide-react';
import { Fragment, useState } from 'react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import { byKeyword, ChosenInput } from './chosen-input';
import { useDatabaseContext } from './database-context';
import { OptionEditor } from './option-editor';
import { OptionPill } from './option-pill';
import { optionGroups, STATUS_GROUP_LABELS } from './options';
import { PropertyEditor } from './property-editor';
import { useToggle } from './use-toggle';

export { STATUS_GROUP_LABELS };

const SEARCH = 'Search for an option…';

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
  const [editing, setEditing] = useState<{ optionId: string } | 'property' | null>(null);
  const { options, type } = property;
  const isStatus = type === 'status';
  const chosen = options.filter((o) => [value].flat().includes(o.id));
  const name = search.trim();
  const exists = options.some((o) => o.name.toLowerCase() === name.toLowerCase());

  const toggle = useToggle(
    chosen.map((o) => o.id),
    (ids) => onChange(ids.length ? ids : null),
  );
  const pick = (id: string) => {
    if (type !== 'multi_select') {
      onChange(id);
      return onClose();
    }
    toggle(id);
    setSearch('');
  };
  const create = () => {
    const color = OPTION_COLORS[options.length % OPTION_COLORS.length]!;
    const group = isStatus ? ('todo' as const) : undefined;
    const option = { id: crypto.randomUUID(), name, color, group };
    actions.addOption(property.id, option);
    pick(option.id);
  };

  const back = () => setEditing(null);
  if (editing === 'property') return <PropertyEditor property={property} onBack={back} />;
  const edited = options.find((o) => o.id === editing?.optionId);
  if (edited) return <OptionEditor property={property} option={edited} onBack={back} />;

  const hint = canEdit ? 'Select an option or create one' : 'Select an option';
  const shown = optionGroups(property).filter((group) => group.options.length > 0);

  return (
    <Command label={SEARCH} filter={byKeyword}>
      <ChosenInput
        chosen={chosen.map((option) => ({
          id: option.id,
          name: option.name,
          pill: <OptionPill option={option} />,
        }))}
        onRemove={
          isStatus ? undefined : (id) => (type === 'multi_select' ? pick(id) : onChange(null))
        }
        placeholder={SEARCH}
        search={search}
        onSearch={setSearch}
      />
      <CommandList>
        {!(name && canEdit) && (
          <CommandEmpty>
            {canEdit ? 'No options yet. Type to create one.' : 'No options'}
          </CommandEmpty>
        )}
        {shown.map((group, index) => (
          <Fragment key={group.group ?? 'all'}>
            {index > 0 && <CommandSeparator />}
            <CommandGroup
              heading={STATUS_GROUP_LABELS.find(([id]) => id === group.group)?.[1] ?? hint}
            >
              {group.options.map((option) => (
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
                  {canEdit && !isStatus && (
                    <button
                      type="button"
                      aria-label={`Edit ${option.name}`}
                      className="hover:bg-accent rounded-sm p-0.5 opacity-0 group-hover/option:opacity-100 group-data-[selected=true]/option:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                      onClick={(event) => {
                        event.stopPropagation();
                        setEditing({ optionId: option.id });
                      }}
                    >
                      <MoreHorizontal />
                    </button>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </Fragment>
        ))}
        {canEdit && name && !exists && (
          <CommandGroup forceMount>
            <CommandItem forceMount value="create" onSelect={create}>
              Create <strong className="truncate">{name}</strong>
            </CommandItem>
          </CommandGroup>
        )}
        {canEdit && isStatus && (
          <>
            <CommandSeparator />
            <CommandGroup>
              <CommandItem value="edit" onSelect={() => setEditing('property')}>
                <SlidersHorizontal /> Edit property
              </CommandItem>
            </CommandGroup>
          </>
        )}
      </CommandList>
    </Command>
  );
}
