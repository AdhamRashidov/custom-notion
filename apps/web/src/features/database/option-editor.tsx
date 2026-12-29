'use client';

import { defaultStatus, OPTION_COLORS, type Property, type PropertyOption } from '@nova/shared';
import { ArrowDown, ArrowLeft, ArrowUp, Check, Trash2 } from 'lucide-react';
import { SelectField } from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDraft } from '@/hooks/use-draft';
import { useDatabaseContext } from './database-context';
import { optionBackground } from './option-pill';
import { STATUS_GROUP_LABELS, stepPlace } from './options';

const STEPS = [
  [-1, 'Move up', ArrowUp],
  [1, 'Move down', ArrowDown],
] as const;

type Props = { property: Property; option: PropertyOption; onBack: () => void };

export function OptionEditor({ property, option, onBack }: Props) {
  const { actions } = useDatabaseContext();
  const update = (changes: Partial<PropertyOption>) =>
    actions.updateOption(property.id, option.id, changes);
  const { text, setText, discard } = useDraft(option.name, (name) => {
    if (name.trim()) update({ name: name.trim() });
  });

  return (
    <div className="space-y-2 p-2">
      <div className="flex gap-1">
        <Button variant="ghost" size="icon" aria-label="Back to options" onClick={onBack}>
          <ArrowLeft />
        </Button>
        <Input
          autoFocus
          onFocus={(event) => event.target.select()}
          aria-label="Option name"
          maxLength={80}
          value={text}
          onChange={(event) => setText(event.target.value)}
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
      <div>
        {STEPS.map(([step, label, Icon]) => {
          const to = stepPlace(property, option.id, step);
          return (
            <Button
              key={label}
              variant="ghost"
              className="w-full justify-start"
              disabled={!to}
              onClick={() => to && actions.moveOption(property.id, option.id, to)}
            >
              <Icon /> {label}
            </Button>
          );
        })}
        {property.type === 'status' && (
          <Button
            variant="ghost"
            className="w-full justify-start"
            disabled={defaultStatus(property) === option.id}
            onClick={() => actions.configureProperty(property.id, { defaultOptionId: option.id })}
          >
            <Check /> Set as default
          </Button>
        )}
      </div>
      <Button
        variant="ghost"
        className="text-destructive w-full justify-start"
        disabled={property.type === 'status' && property.options.length === 1}
        onClick={() => {
          discard();
          onBack();
          actions.removeOption(property.id, option.id);
        }}
      >
        <Trash2 /> Delete
      </Button>
    </div>
  );
}
