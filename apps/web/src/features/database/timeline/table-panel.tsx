'use client';

import { COLUMN_WIDTH, type Property, TITLE_ID } from '@nova/shared';
import { ChevronsLeft, GripVertical } from 'lucide-react';
import { type ComponentProps, useState } from 'react';
import { Button } from '@/components/ui/button';
import { pageTitle } from '@/features/pages/page-tree';
import { ColumnHeader } from '../column-header';
import { useDatabaseContext } from '../database-context';
import { PropertyCell } from '../property-cell';
import { type Row, TITLE_PROPERTY } from '../rows';
import { TitleCell } from '../table-row';

const TITLE_WIDTH = 268;
const PROPERTY_WIDTH = 140;
/** Jadval ekranning yarmidan ko'pini egallamaydi: qolgani vaqt o'qiga. */
const MAX_SHARE = 0.5;

export type Column = { property: Property; width: number };

/** Chapdagi jadvalning ustunlari: nomi va sig'ganicha ko'rinadigan ustunlar. */
export function useTableColumns(available: number) {
  const { properties, view, actions } = useDatabaseContext();
  const [resizing, setResizing] = useState<{ id: string; width: number } | null>(null);
  const max = Math.max(COLUMN_WIDTH.min, available * MAX_SHARE);
  const columns: Column[] = [];
  let total = 0;
  for (const property of [TITLE_PROPERTY, ...properties]) {
    const { id } = property;
    if (view.hidden.includes(id)) continue;
    const wanted =
      resizing?.id === id
        ? resizing.width
        : (view.widths[id] ?? (id === TITLE_ID ? TITLE_WIDTH : PROPERTY_WIDTH));
    const width = id === TITLE_ID ? Math.min(wanted, max) : wanted;
    if (total + width > max) break;
    total += width;
    columns.push({ property, width });
  }
  const onResize = (id: string) => (width: number, done: boolean) => {
    setResizing(done ? null : { id, width });
    if (done) actions.configureView({ widths: { [id]: width } });
  };
  return { columns, width: total, onResize };
}

type HeaderProps = {
  columns: Column[];
  onResize: ReturnType<typeof useTableColumns>['onResize'];
  onFilterAdded: (filterId: string) => void;
  onHide: () => void;
};

export function TableHeader({ columns, onResize, onFilterAdded, onHide }: HeaderProps) {
  return (
    <>
      {columns.map(({ property, width }) => (
        <div
          key={property.id}
          role="columnheader"
          className="relative shrink-0 border-t"
          style={{ width }}
        >
          <ColumnHeader
            property={property}
            onResize={onResize(property.id)}
            onFilterAdded={onFilterAdded}
          />
          {property.id === TITLE_ID && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Hide table"
              className="text-muted-foreground absolute top-1/2 right-1.5 -translate-y-1/2"
              onClick={onHide}
            >
              <ChevronsLeft />
            </Button>
          )}
        </div>
      ))}
    </>
  );
}

type RowProps = {
  row: Row;
  columns: Column[];
  isNaming: boolean;
  onNamed: () => void;
  onOpen: () => void;
  /** Saralangan yoki guruhlangan bo'lsa qo'lda tartiblab bo'lmaydi */
  handleProps?: ComponentProps<'button'>;
};

/** Kataklar Table ko'rinishidagidek tahrirlanadi, faqat qatori pastroq. */
export function TableCells({ row, columns, isNaming, onNamed, onOpen, handleProps }: RowProps) {
  return (
    <>
      {handleProps && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Drag ${pageTitle(row.page)}`}
          className="hover:bg-accent text-muted-foreground absolute top-2 -ml-5 cursor-grab rounded-sm py-0.5 opacity-0 group-hover/row:opacity-100"
          {...handleProps}
        >
          <GripVertical className="size-4" />
        </button>
      )}
      {columns.map(({ property, width }) => (
        <div
          key={property.id}
          role="cell"
          className="shrink-0 border-r border-b [&_[data-cell]]:h-[34px] [&_[data-cell]]:min-h-0 [&_[data-cell]]:py-[7px]"
          style={{ width }}
        >
          {property.id === TITLE_ID ? (
            <TitleCell
              page={row.page}
              wrap={false}
              isNaming={isNaming}
              onNamed={onNamed}
              onOpen={onOpen}
            />
          ) : (
            <PropertyCell property={property} row={row} />
          )}
        </div>
      ))}
    </>
  );
}
