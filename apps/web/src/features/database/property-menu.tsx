'use client';

import {
  convertValues,
  hasOptions,
  type Property,
  type PropertyType,
  type Sort,
  TITLE_ID,
} from '@nova/shared';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  EyeOff,
  ListFilter,
  Pencil,
  Plus,
  Repeat2,
  Sigma,
  SlidersHorizontal,
  Trash2,
  WrapText,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAfterClose } from '@/hooks/use-after-close';
import { CalculationItems } from './calculation-items';
import { useDatabaseContext } from './database-context';
import { newFilter } from './operators';
import { PropertyEditor } from './property-editor';
import { PropertyTypeItems } from './property-type-menu';

type Props = {
  property: Property;
  onRename: () => void;
  onFilterAdded: (filterId: string) => void;
  children: ReactNode;
};

/** Ustun sarlavhasi bosilganda ochiladigan menyu. Name ustuni nomlanmaydi, yashirilmaydi va o'chirilmaydi. */
export function PropertyMenu({ property, onRename, onFilterAdded, children }: Props) {
  const { properties, view, rows, actions } = useDatabaseContext();
  const [confirming, setConfirming] = useState<{ type: PropertyType; lost: number } | 'delete'>();
  const [editing, setEditing] = useState(false);
  const { afterClose, onCloseAutoFocus } = useAfterClose();
  const { id } = property;
  const isTitle = id === TITLE_ID;
  const index = properties.findIndex((p) => p.id === id);
  const idAt = (position: number) => properties[position]?.id ?? null;
  const wrapped = view.wrapped.includes(id);

  const sort = (direction: Sort['direction']) =>
    actions.configureView({ sorts: [{ propertyId: id, direction }] });
  const addFilter = () => {
    const filter = newFilter(property);
    actions.configureView({ filters: [...view.filters, filter] });
    onFilterAdded(filter.id);
  };
  const changeType = (type: PropertyType) => {
    if (type === property.type) return;
    const stored = rows.map((row) => row.values[id]);
    const { lost } = convertValues(property, type, stored, () => crypto.randomUUID());
    if (lost > 0) setConfirming({ type, lost });
    else actions.changeType(id, type);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56" onCloseAutoFocus={onCloseAutoFocus}>
          {!isTitle && (
            <>
              <DropdownMenuItem onSelect={() => afterClose(onRename)}>
                <Pencil /> Rename
              </DropdownMenuItem>
              {hasOptions(property.type) && (
                <DropdownMenuItem onSelect={() => afterClose(() => setEditing(true))}>
                  <SlidersHorizontal /> Edit property
                </DropdownMenuItem>
              )}
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Repeat2 /> Change type
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="max-h-96 overflow-y-auto">
                  <PropertyTypeItems onPick={changeType} />
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem onSelect={() => afterClose(addFilter)}>
            <ListFilter /> Filter
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => sort('ascending')}>
            <ArrowUp /> Sort ascending
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => sort('descending')}>
            <ArrowDown /> Sort descending
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <Sigma /> Calculate
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <CalculationItems property={property} />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() =>
              actions.configureView({
                wrapped: wrapped
                  ? view.wrapped.filter((other) => other !== id)
                  : [...view.wrapped, id],
              })
            }
          >
            <WrapText /> {wrapped ? 'Unwrap content' : 'Wrap content'}
          </DropdownMenuItem>
          {!isTitle && (
            <>
              <DropdownMenuItem
                onSelect={() => actions.configureView({ hidden: [...view.hidden, id] })}
              >
                <EyeOff /> Hide
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={index === 0}
                onSelect={() => actions.moveProperty(id, idAt(index - 2))}
              >
                <ArrowLeft /> Move left
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={index === properties.length - 1}
                onSelect={() => actions.moveProperty(id, idAt(index + 1))}
              >
                <ArrowRight /> Move right
              </DropdownMenuItem>
              <InsertProperty label="Insert left" afterId={idAt(index - 1)} />
            </>
          )}
          <InsertProperty label="Insert right" afterId={isTitle ? null : id} />
          {!isTitle && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setConfirming('delete')}>
                <Trash2 /> Delete property
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {editing && (
        <Dialog open onOpenChange={setEditing}>
          <DialogContent aria-describedby={undefined} className="gap-0 p-2 sm:max-w-80">
            <DialogTitle className="px-2 pt-1">Edit property</DialogTitle>
            <PropertyEditor property={property} />
          </DialogContent>
        </Dialog>
      )}
      {confirming === 'delete' && (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirming(undefined)}
          title={`Delete “${property.name}”?`}
          description="Its values will be removed from every page in this database. You can’t undo this."
          confirmLabel="Delete property"
          onConfirm={() => {
            setConfirming(undefined);
            actions.removeProperty(id);
          }}
        />
      )}
      {typeof confirming === 'object' && (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirming(undefined)}
          title={`Change the type of “${property.name}”?`}
          description={`${confirming.lost} ${confirming.lost === 1 ? 'value' : 'values'} can’t be fully converted, so some data will be lost. You can’t undo this.`}
          confirmLabel="Change type"
          onConfirm={() => {
            setConfirming(undefined);
            actions.changeType(id, confirming.type);
          }}
        />
      )}
    </>
  );
}

function InsertProperty({ label, afterId }: { label: string; afterId: string | null }) {
  const { actions } = useDatabaseContext();
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <Plus /> {label}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="max-h-96 overflow-y-auto">
        <PropertyTypeItems onPick={(type) => actions.addProperty({ type, afterId })} />
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
