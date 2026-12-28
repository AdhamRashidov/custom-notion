'use client';

import type { Property } from '@nova/shared';
import {
  ArrowLeft,
  ArrowUpDown,
  ChevronRight,
  Eye,
  EyeOff,
  ListFilter,
  type LucideIcon,
  Settings2,
  Table2,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useCommitOnLeave } from '@/hooks/use-commit-on-leave';
import { useDatabaseContext } from './database-context';
import { PropertyPicker } from './property-picker';
import { PropertyIcon } from './property-types';
import { TITLE_PROPERTY } from './rows';
import { SortEditor } from './sort-editor';

type Section = 'main' | 'visibility' | 'sort';
type Props = { onAddFilter: (property: Property) => void };

export function ViewSettings({ onAddFilter }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="View settings">
          <Settings2 />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[290px] gap-1 p-2">
        <Panel
          onAddFilter={(property) => {
            setOpen(false);
            onAddFilter(property);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function Panel({ onAddFilter }: Props) {
  const { properties, view } = useDatabaseContext();
  const [section, setSection] = useState<Section>('main');
  const back = () => setSection('main');
  const shown = properties.length - view.hidden.length;

  if (section === 'visibility') {
    return (
      <SubPanel title="Property visibility" onBack={back}>
        <PropertyVisibility />
      </SubPanel>
    );
  }
  if (section === 'sort') {
    return (
      <SubPanel title="Sort" onBack={back}>
        <SortEditor />
      </SubPanel>
    );
  }
  return (
    <>
      <h2 className="px-2 py-1 text-xs font-medium">View settings</h2>
      <ViewName />
      <div className="flex h-7 items-center gap-2 px-2 text-sm">
        <Table2 className="size-4 opacity-60" /> Layout
        <span className="text-muted-foreground ml-auto">Table</span>
      </div>
      <SettingsRow
        icon={Eye}
        label="Property visibility"
        value={`${shown} shown`}
        onClick={() => setSection('visibility')}
      />
      <PropertyPicker
        title="Filter by"
        properties={[TITLE_PROPERTY, ...properties]}
        onPick={onAddFilter}
      >
        <SettingsRow icon={ListFilter} label="Filter" value={String(view.filters.length || '')} />
      </PropertyPicker>
      <SettingsRow
        icon={ArrowUpDown}
        label="Sort"
        value={String(view.sorts.length || '')}
        onClick={() => setSection('sort')}
      />
    </>
  );
}

type RowProps = { icon: LucideIcon; label: string; value: string; onClick?: () => void };

function SettingsRow({ icon: Icon, label, value, ...props }: RowProps) {
  return (
    <button
      type="button"
      className="hover:bg-accent flex h-7 w-full items-center gap-2 rounded-md px-2 text-sm"
      {...props}
    >
      <Icon className="size-4 opacity-60" /> {label}
      <span className="text-muted-foreground ml-auto">{value}</span>
      <ChevronRight className="size-4 opacity-40" />
    </button>
  );
}

type SubPanelProps = { title: string; onBack: () => void; children: ReactNode };

function SubPanel({ title, onBack, children }: SubPanelProps) {
  return (
    <>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" aria-label="Back" onClick={onBack}>
          <ArrowLeft />
        </Button>
        <h2 className="text-sm font-medium">{title}</h2>
      </div>
      {children}
    </>
  );
}

function ViewName() {
  const { view, actions } = useDatabaseContext();
  const [name, setName] = useState(view.name);
  const save = () => {
    const next = name.trim();
    if (next && next !== view.name) actions.configureView({ name: next });
  };
  useCommitOnLeave(save);
  return (
    <Input
      aria-label="View name"
      maxLength={80}
      value={name}
      onChange={(event) => setName(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => event.key === 'Enter' && save()}
    />
  );
}

function PropertyVisibility() {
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
