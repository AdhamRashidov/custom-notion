'use client';

import type { Property } from '@nova/shared';
import { Plus } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { AddProperty } from './add-property';
import { CalculationRow } from './calculation-row';
import { ColumnHeader } from './column-header';
import { useDatabaseContext } from './database-context';
import { type Group, valuesInGroup } from './group/group';
import type { useRowMoves } from './group/use-row-moves';
import type { LayoutProps } from './layouts';
import { LoadMore } from './load-more';
import type { Selection } from './selection/use-selection';
import { TableRow } from './table-row';
import { useLimit } from './use-limit';

const ROWS_AT_ONCE = 50;
const FOOTER = 'ml-6 w-[calc(100%-1.5rem)] border-b sm:ml-11 sm:w-[calc(100%-2.75rem)]';

const ARROWS: Record<string, [rows: number, columns: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** Yopiq kataklar orasida strelkalar bilan yurish. */
function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const step = ARROWS[event.key];
  if (!step || !(event.target instanceof HTMLElement) || !event.target.matches('[data-cell]')) {
    return;
  }
  const cell = event.target.closest('[role="cell"]')!;
  const row = cell.parentElement!;
  const rows = [...event.currentTarget.querySelectorAll('[role="row"]:has([data-cell])')];
  const cells = (parent: Element) => [...parent.querySelectorAll('[role="cell"]')];
  const nextRow = rows[rows.indexOf(row) + step[0]];
  const next = nextRow && cells(nextRow)[cells(row).indexOf(cell) + step[1]];
  event.preventDefault();
  next?.querySelector<HTMLElement>('[data-cell]')?.focus();
}

type Props = LayoutProps & {
  group: Group;
  /** Guruhlanmagan jadvalda bo'lmaydi */
  property?: Property;
  columns: Property[];
  widthOf: (id: string) => number;
  onResize: (id: string) => (width: number, done: boolean) => void;
  moves: ReturnType<typeof useRowMoves>;
  /** Faqat qatorlarni o'zgartira oladigan odamda */
  selection?: Selection;
};

/** Bitta guruhning jadvali: o'z sarlavhasi, qatorlari va hisoblari bilan. */
export function TableSection({
  group,
  property,
  columns,
  widthOf,
  onResize,
  moves,
  selection,
  newRow,
  onRowNamed,
  openRowId,
  onOpenRow,
  onFilterAdded,
  onAddRow,
}: Props) {
  const { view, canEdit } = useDatabaseContext();
  const { rows } = group;
  // Yangi qator chegaradan pastda bo'lsa ham ko'rinadi: hozir uning nomi yoziladi
  const { shown, rest, loadMore } = useLimit(
    rows,
    ROWS_AT_ONCE,
    ({ page }) => page.id === newRow?.id,
  );
  const ids = rows.map(({ page }) => page.id);
  const selectedCount = selection ? ids.filter(selection.has).length : 0;
  // Saralangan jadvalda tartib qo'lda o'zgarmaydi, boshqa guruhga esa ko'chirsa bo'ladi
  const isDraggable = view.sorts.length === 0 || property !== undefined;

  return (
    <div
      role="table"
      aria-label={group.label || view.name}
      className="w-max min-w-full"
      onKeyDown={moveFocus}
      {...moves.groupProps(group.key)}
    >
      <div role="row" className="group/head flex h-9">
        <div className="flex w-6 shrink-0 items-center justify-end pr-1.5 sm:w-11">
          {selection && rows.length > 0 && (
            <input
              type="checkbox"
              aria-label="Select all pages"
              className="accent-primary size-3.5 opacity-0 group-hover/head:opacity-100 checked:opacity-100 indeterminate:opacity-100 focus-visible:opacity-100"
              checked={selectedCount === ids.length}
              ref={(input) => {
                if (input) input.indeterminate = selectedCount > 0 && selectedCount < ids.length;
              }}
              onChange={() => selection.toggleAll(ids)}
            />
          )}
        </div>
        {columns.map((column) => (
          <div
            key={column.id}
            role="columnheader"
            className="shrink-0 border-y"
            style={{ width: widthOf(column.id) }}
          >
            <ColumnHeader
              property={column}
              onResize={onResize(column.id)}
              onFilterAdded={onFilterAdded}
            />
          </div>
        ))}
        {canEdit ? (
          <AddProperty>
            <button
              type="button"
              className="text-muted-foreground hover:bg-accent flex flex-1 items-center gap-1.5 border-y px-2 text-sm whitespace-nowrap"
            >
              <Plus className="size-4" /> Add property
            </button>
          </AddProperty>
        ) : (
          <div className="flex-1 border-y" />
        )}
      </div>
      {shown.map((row) => {
        const { id } = row.page;
        const item = { group: group.key, id };
        return (
          <TableRow
            key={id}
            row={row}
            columns={columns}
            widthOf={widthOf}
            isNaming={newRow?.id === id && newRow.isNaming}
            onNamed={onRowNamed}
            isOpen={openRowId === id}
            onOpen={() => onOpenRow(id)}
            marker={moves.markerOf(item)}
            dropProps={moves.dropProps(item)}
            handleProps={
              isDraggable && moves.movesOf(row, group) ? moves.itemProps(item) : undefined
            }
            isSelected={selection?.has(id) ?? false}
            onSelect={selection && ((extend) => selection.toggle(id, extend))}
          />
        );
      })}
      <LoadMore rest={rest} onClick={loadMore} className={FOOTER} />
      {onAddRow && (
        <button
          type="button"
          className={`${FOOTER} text-muted-foreground hover:bg-accent flex h-9 items-center gap-1.5 px-2 text-sm`}
          onClick={() => onAddRow({ values: valuesInGroup(property, group) })}
        >
          <Plus className="size-4" /> New page
        </button>
      )}
      <CalculationRow columns={columns} rows={rows} widthOf={widthOf} />
    </div>
  );
}
