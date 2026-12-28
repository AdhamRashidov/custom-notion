'use client';

import { COLUMN_WIDTH, type Property, TITLE_ID } from '@nova/shared';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { type PointerEvent, useState } from 'react';
import { Input } from '@/components/ui/input';
import { useCommitOnLeave } from '@/hooks/use-commit-on-leave';
import { useDatabaseContext } from './database-context';
import { PropertyMenu } from './property-menu';
import { PropertyIcon } from './property-types';

type Props = {
  property: Property;
  onResize: (width: number, done: boolean) => void;
  onFilterAdded: (filterId: string) => void;
};

export function ColumnHeader({ property, onResize, onFilterAdded }: Props) {
  const { view } = useDatabaseContext();
  const [renaming, setRenaming] = useState(false);
  const sort = view.sorts.find((s) => s.propertyId === property.id);
  const SortIcon = sort?.direction === 'ascending' ? ArrowUp : ArrowDown;
  return (
    <div className="relative h-full border-r">
      {renaming ? (
        <RenameProperty property={property} onDone={() => setRenaming(false)} />
      ) : (
        <PropertyMenu
          property={property}
          onRename={() => setRenaming(true)}
          onFilterAdded={onFilterAdded}
        >
          <button
            type="button"
            className="text-muted-foreground hover:bg-accent flex size-full items-center gap-1.5 px-2 text-sm"
          >
            {property.id === TITLE_ID ? (
              <span aria-hidden className="text-xs font-medium opacity-80">
                Aa
              </span>
            ) : (
              <PropertyIcon type={property.type} />
            )}
            <span className="truncate">{property.name}</span>
            {sort && (
              <SortIcon aria-label={`Sorted ${sort.direction}`} className="size-3.5 shrink-0" />
            )}
          </button>
        </PropertyMenu>
      )}
      <ResizeHandle name={property.name} onResize={onResize} />
    </div>
  );
}

const clampWidth = (width: number) =>
  Math.round(Math.min(COLUMN_WIDTH.max, Math.max(COLUMN_WIDTH.min, width)));

function ResizeHandle({ name, onResize }: { name: string; onResize: Props['onResize'] }) {
  const start = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const handle = event.currentTarget;
    const from = event.clientX;
    const width = handle.parentElement!.offsetWidth;
    const widthAt = (x: number) => clampWidth(width + x - from);
    handle.setPointerCapture(event.pointerId);
    const move = (e: globalThis.PointerEvent) => onResize(widthAt(e.clientX), false);
    const end = (e: globalThis.PointerEvent) => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      onResize(widthAt(e.clientX), true);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${name}`}
      className="hover:bg-primary/40 active:bg-primary/60 absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize touch-none"
      onPointerDown={start}
    />
  );
}

function RenameProperty({ property, onDone }: { property: Property; onDone: () => void }) {
  const { actions } = useDatabaseContext();
  const [name, setName] = useState(property.name);
  useCommitOnLeave(() => {
    const next = name.trim();
    if (next && next !== property.name) actions.renameProperty(property.id, next);
  });
  return (
    <Input
      autoFocus
      aria-label="Property name"
      maxLength={80}
      value={name}
      className="h-full rounded-none"
      onFocus={(event) => event.target.select()}
      onChange={(event) => setName(event.target.value)}
      onBlur={onDone}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) onDone();
        if (event.key === 'Escape') setName(property.name);
      }}
    />
  );
}
