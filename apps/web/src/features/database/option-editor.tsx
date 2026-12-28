'use client';

import { OPTION_COLORS, type Property, type PropertyOption } from '@nova/shared';
import { ArrowLeft, Check, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { SelectField } from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCommitOnLeave } from '@/hooks/use-commit-on-leave';
import { useDatabaseContext } from './database-context';
import { STATUS_GROUP_LABELS } from './option-picker';
import { optionBackground } from './option-pill';

type Props = { property: Property; option: PropertyOption; onBack: () => void };

export function OptionEditor({ property, option, onBack }: Props) {
  const { actions } = useDatabaseContext();
  const [name, setName] = useState(option.name);
  const update = (changes: Partial<PropertyOption>) =>
    actions.updateOption(property.id, option.id, changes);
  const rename = () => {
    const next = name.trim();
    if (next && next !== option.name) update({ name: next });
  };
  useCommitOnLeave(rename);

  return (
    <div className="space-y-2 p-2">
      <div className="flex gap-1">
        <Button variant="ghost" size="icon" aria-label="Back to options" onClick={onBack}>
          <ArrowLeft />
        </Button>
        <Input
          autoFocus
          aria-label="Option name"
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && onBack()}
        />
      </div>
      {property.type === 'status' && (
        <SelectField
          label="Group"
          className="w-full"
          value={option.group ?? 'todo'}
          options={STATUS_GROUP_LABELS}
          onValueChange={(group) => update({ group })}
        />
      )}
      <div role="group" aria-label="Color" className="grid grid-cols-9 gap-1">
        {OPTION_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={color}
            aria-pressed={color === option.color}
            style={optionBackground(color)}
            className="grid size-6 place-items-center rounded-sm border"
            onClick={() => update({ color })}
          >
            {color === option.color && <Check className="size-3.5" />}
          </button>
        ))}
      </div>
      <Button
        variant="ghost"
        className="text-destructive w-full justify-start"
        disabled={property.type === 'status' && property.options.length === 1}
        onClick={() => {
          setName(option.name);
          onBack();
          actions.removeOption(property.id, option.id);
        }}
      >
        <Trash2 /> Delete
      </Button>
    </div>
  );
}
