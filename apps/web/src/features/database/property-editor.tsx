'use client';

import {
  defaultStatus,
  OPTION_COLORS,
  type Property,
  type PropertyOption,
  type StatusGroup,
} from '@nova/shared';
import { ArrowLeft, ChevronRight, GripVertical, Plus } from 'lucide-react';
import { type DragEvent, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDraft } from '@/hooks/use-draft';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from './database-context';
import { OptionEditor } from './option-editor';
import { OptionPill } from './option-pill';
import { ChoiceRow, SwitchRow } from './settings/controls';
import { dropPlace, optionGroups, STATUS_GROUP_LABELS, stepPlace } from './options';
import { PropertyIcon } from './property-types';

const SHOW_AS = [
  ['select', 'Select'],
  ['checkbox', 'Checkbox'],
] as const;

type Props = { property: Property; onBack?: () => void };

/** Select, Multi-select va Status ustunining sozlamalari: nomi, variantlari va ko'rinishi. */
export function PropertyEditor({ property, onBack }: Props) {
  const { actions, view } = useDatabaseContext();
  const [editingId, setEditingId] = useState<string | null>(null);
  const { text, setText, save } = useDraft(property.name, (name) => {
    if (name.trim()) actions.renameProperty(property.id, name.trim());
  });
  const editing = property.options.find((o) => o.id === editingId);
  if (editing) {
    return <OptionEditor property={property} option={editing} onBack={() => setEditingId(null)} />;
  }
  const isWrapped = view.wrapped.includes(property.id);

  const add = (group: StatusGroup | undefined) => {
    const { options } = property;
    const option = {
      id: crypto.randomUUID(),
      name: 'New option',
      color: OPTION_COLORS[options.length % OPTION_COLORS.length]!,
      group,
    };
    actions.addOption(property.id, option);
    setEditingId(option.id);
  };

  return (
    <div className="max-h-[min(32rem,80vh)] overflow-y-auto">
      <div className="flex items-center gap-1.5 p-2">
        {onBack && (
          <Button variant="ghost" size="icon" aria-label="Back to options" onClick={onBack}>
            <ArrowLeft />
          </Button>
        )}
        <PropertyIcon type={property.type} />
        <Input
          aria-label="Property name"
          maxLength={80}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={save}
          onKeyDown={(event) => event.key === 'Enter' && save()}
        />
      </div>
      <OptionLists property={property} onAdd={add} onEdit={setEditingId} />
      <div className="border-t p-1">
        <SwitchRow
          label="Wrap content"
          checked={isWrapped}
          onChange={() =>
            actions.configureView({
              wrapped: isWrapped
                ? view.wrapped.filter((id) => id !== property.id)
                : [...view.wrapped, property.id],
            })
          }
        />
        {property.type === 'status' && (
          <ChoiceRow
            label="Display as"
            value={property.showAs ?? 'select'}
            options={SHOW_AS}
            onChange={(showAs) => actions.configureProperty(property.id, { showAs })}
          />
        )}
      </div>
    </div>
  );
}

type ListsProps = {
  property: Property;
  onAdd: (group: StatusGroup | undefined) => void;
  onEdit: (id: string) => void;
};

/** Tutqichidan sudrab yoki unda turib ↑/↓ bilan ko'chiriladi; Status'da guruhlar orasida ham. */
function OptionLists({ property, onAdd, onEdit }: ListsProps) {
  const { actions } = useDatabaseContext();
  const [dragged, setDragged] = useState<string | null>(null);
  const [target, setTarget] = useState<{ id: string; after: boolean } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const movedId = useRef<string | null>(null);
  // Guruh almashganda qator qayta yaratiladi: fokus o'sha variantda qoladi
  useEffect(() => {
    if (!movedId.current) return;
    const handle = `[data-option-handle="${movedId.current}"]`;
    list.current?.querySelector<HTMLElement>(handle)?.focus();
    movedId.current = null;
  }, [property.options]);
  const reset = () => {
    setDragged(null);
    setTarget(null);
  };
  const move = (to: ReturnType<typeof stepPlace>, id: string) =>
    to && actions.moveOption(property.id, id, to);

  const dropProps = (id: string, isHeader = false) => ({
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (!dragged) return;
      event.preventDefault();
      const { top, height } = event.currentTarget.getBoundingClientRect();
      const after = isHeader || event.clientY > top + height / 2;
      if (target?.id !== id || target.after !== after) setTarget({ id, after });
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      if (!dragged || !target) return;
      event.preventDefault();
      if (target.id !== dragged) move(dropPlace(property, dragged, target), dragged);
      reset();
    },
  });
  const marker = (id: string) =>
    target?.id === id &&
    dragged !== id &&
    (target.after
      ? 'after:bg-primary after:absolute after:inset-x-1 after:bottom-0 after:h-0.5'
      : 'before:bg-primary before:absolute before:inset-x-1 before:top-0 before:h-0.5');

  const row = (option: PropertyOption) => (
    <li
      key={option.id}
      className={cn('hover:bg-accent relative flex h-8 items-center rounded-md', marker(option.id))}
      {...dropProps(option.id)}
    >
      <button
        type="button"
        draggable
        data-option-handle={option.id}
        aria-label={`Move ${option.name}`}
        aria-keyshortcuts="ArrowUp ArrowDown"
        className="text-muted-foreground cursor-grab rounded-sm p-1"
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', option.name);
          setDragged(option.id);
        }}
        onDragEnd={reset}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          movedId.current = option.id;
          move(stepPlace(property, option.id, event.key === 'ArrowUp' ? -1 : 1), option.id);
        }}
      >
        <GripVertical className="size-3.5" />
      </button>
      <button
        type="button"
        aria-label={`Edit ${option.name}`}
        className="flex h-full min-w-0 flex-1 items-center gap-2 pr-2"
        onClick={() => onEdit(option.id)}
      >
        <OptionPill option={option} />
        <span className="flex-1" />
        {property.type === 'status' && defaultStatus(property) === option.id && (
          <span className="text-muted-foreground text-[10px] font-medium">DEFAULT</span>
        )}
        <ChevronRight className="size-4 shrink-0 opacity-40" />
      </button>
    </li>
  );

  return (
    <div ref={list} className="space-y-1 p-1">
      {optionGroups(property).map(({ group, options }) => {
        const label = STATUS_GROUP_LABELS.find(([id]) => id === group)?.[1] ?? 'Options';
        return (
          <section key={label} aria-label={label}>
            <div
              className={cn(
                'text-muted-foreground relative flex h-7 items-center justify-between pr-1 pl-2 text-xs font-medium',
                group && marker(group),
              )}
              {...(group && dropProps(group, true))}
            >
              {label}
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Add an option to ${label}`}
                onClick={() => onAdd(group)}
              >
                <Plus />
              </Button>
            </div>
            <ul>{options.map(row)}</ul>
          </section>
        );
      })}
    </div>
  );
}
