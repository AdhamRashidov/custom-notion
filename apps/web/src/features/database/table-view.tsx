'use client';

import { COLUMN_WIDTH, TITLE_ID } from '@nova/shared';
import { useState } from 'react';
import { useDatabaseContext } from './database-context';
import { GroupSections } from './group/group-sections';
import { useGroups } from './group/use-groups';
import { useRowMoves } from './group/use-row-moves';
import type { LayoutProps } from './layouts';
import { shownProperties, TITLE_PROPERTY } from './rows';
import { SelectionBar } from './selection/selection-bar';
import { useSelection } from './selection/use-selection';
import { TableSection } from './table-section';
import { scrollAtEdge } from './use-drag';

export function TableView(props: LayoutProps) {
  const { rows, onAddRow } = props;
  const { properties, view, actions } = useDatabaseContext();
  const { property, ...groups } = useGroups(rows);
  const moves = useRowMoves({ groups: groups.all, property });
  const [resizing, setResizing] = useState<{ id: string; width: number } | null>(null);
  // Bitta qator bir nechta guruhda turishi mumkin
  const inOrder = [
    ...new Set(groups.shown.flatMap((group) => group.rows.map(({ page }) => page.id))),
  ];
  const selection = useSelection(inOrder);
  const isSelected = new Set(selection.selected);
  const selectedRows = rows.filter(({ page }) => isSelected.has(page.id));

  const widthOf = (id: string) => {
    if (resizing?.id === id) return resizing.width;
    return view.widths[id] ?? (id === TITLE_ID ? COLUMN_WIDTH.title : COLUMN_WIDTH.other);
  };
  const resize = (id: string) => (width: number, done: boolean) => {
    setResizing(done ? null : { id, width });
    if (done) actions.configureView({ widths: { [id]: width } });
  };

  return (
    <>
      {selectedRows.length > 0 && <SelectionBar rows={selectedRows} onClear={selection.clear} />}
      <div className="-ml-6 overflow-x-auto pb-4 sm:-ml-11" onDragOver={scrollAtEdge}>
        <GroupSections
          groups={groups}
          property={property}
          onAddRow={onAddRow}
          isOver={moves.isOver}
          className="left-6 ml-6 sm:left-11 sm:ml-11"
        >
          {(group) => (
            <TableSection
              {...props}
              group={group}
              property={property}
              columns={[TITLE_PROPERTY, ...shownProperties(properties, view)]}
              widthOf={widthOf}
              onResize={resize}
              moves={moves}
              selection={onAddRow && selection}
            />
          )}
        </GroupSections>
      </div>
      {moves.sortDialog}
    </>
  );
}
