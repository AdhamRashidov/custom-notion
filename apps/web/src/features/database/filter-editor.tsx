'use client';

import { type Filter, hasOptions, type Property } from '@nova/shared';
import { Check, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { SelectField } from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCommitOnLeave } from '@/hooks/use-commit-on-leave';
import { RELATIVE_DATES, type RelativeDate } from './dates';
import { defaultFilterValue, needsValue, OPERATORS } from './operators';
import { OptionPill } from './option-pill';

type Props = {
  filter: Filter;
  property: Property;
  onChange: (filter: Filter) => void;
  onRemove: () => void;
};

export function FilterEditor({ filter, property, onChange, onRemove }: Props) {
  return (
    <div className="space-y-2 p-2">
      <div className="flex items-center gap-1.5">
        <span className="text-muted-foreground truncate text-sm">{property.name}</span>
        <SelectField
          label="Condition"
          value={filter.operator}
          options={OPERATORS[property.type]}
          onValueChange={(operator) => {
            const isList = (o: Filter['operator']) => o === 'is_between' || o === 'is_relative';
            const keep = !isList(operator) && !isList(filter.operator);
            const value = keep ? filter.value : defaultFilterValue(property.type, operator);
            onChange({ ...filter, operator, value });
          }}
        />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Delete filter"
          className="ml-auto"
          onClick={onRemove}
        >
          <Trash2 />
        </Button>
      </div>
      {needsValue(filter.operator) && (
        <FilterValue
          key={filter.operator}
          filter={filter}
          property={property}
          onChange={(value) => onChange({ ...filter, value })}
        />
      )}
    </div>
  );
}

type ValueProps = Pick<Props, 'filter' | 'property'> & {
  onChange: (value: Filter['value']) => void;
};

function FilterValue({ filter: { operator, value }, property, onChange }: ValueProps) {
  if (hasOptions(property.type)) {
    const chosen = Array.isArray(value) ? value : [];
    return (
      <div role="group" aria-label="Options" className="max-h-60 overflow-y-auto">
        {property.options.length === 0 && (
          <p className="text-muted-foreground px-1 py-2 text-sm">
            This property has no options yet
          </p>
        )}
        {property.options.map((option) => {
          const selected = chosen.includes(option.id);
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              className="hover:bg-accent flex h-7 w-full items-center gap-2 rounded-md px-1"
              onClick={() =>
                onChange(
                  selected ? chosen.filter((id) => id !== option.id) : [...chosen, option.id],
                )
              }
            >
              <OptionPill option={option} />
              {selected && <Check className="ml-auto size-4 shrink-0" />}
            </button>
          );
        })}
      </div>
    );
  }
  if (property.type === 'checkbox') {
    return (
      <SelectField
        label="Value"
        className="w-full"
        value={String(value !== false)}
        options={[
          ['true', 'Checked'],
          ['false', 'Unchecked'],
        ]}
        onValueChange={(next) => onChange(next === 'true')}
      />
    );
  }
  if (operator === 'is_relative') {
    return (
      <SelectField
        label="Period"
        className="w-full"
        value={value as RelativeDate}
        options={RELATIVE_DATES}
        onValueChange={onChange}
      />
    );
  }
  if (['date', 'created_time', 'last_edited_time'].includes(property.type)) {
    if (operator !== 'is_between') {
      return (
        <Input
          type="date"
          aria-label="Date"
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => onChange(event.target.value || null)}
        />
      );
    }
    const [from = '', to = ''] = Array.isArray(value) ? value : [];
    return (
      <div className="flex gap-1">
        <Input
          type="date"
          aria-label="From"
          value={from}
          onChange={(event) => onChange([event.target.value, to])}
        />
        <Input
          type="date"
          aria-label="To"
          value={to}
          onChange={(event) => onChange([from, event.target.value])}
        />
      </div>
    );
  }
  return (
    <TextValue
      numeric={property.type === 'number'}
      initial={value === null ? '' : String(value)}
      onChange={onChange}
    />
  );
}

type TextValueProps = {
  numeric: boolean;
  initial: string;
  onChange: (value: string | number | null) => void;
};

/** Har harfda emas, Enter bosilganda yoki maydondan chiqilganda qo'llanadi. */
function TextValue({ numeric, initial, onChange }: TextValueProps) {
  const [text, setText] = useState(initial);
  const [applied, setApplied] = useState(initial);
  const apply = () => {
    if (text === applied) return;
    setApplied(text);
    onChange(!text ? null : numeric ? Number(text) : text);
  };
  useCommitOnLeave(apply);
  return (
    <Input
      autoFocus
      type={numeric ? 'number' : 'text'}
      step="any"
      aria-label="Value"
      placeholder="Type a value…"
      maxLength={500}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={apply}
      onKeyDown={(event) => event.key === 'Enter' && apply()}
    />
  );
}
