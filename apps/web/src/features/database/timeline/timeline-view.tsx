'use client';

import { ChevronDown, ChevronRight, ChevronsRight, Plus } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { can } from '@/features/pages/page-permissions';
import { useIsMobile } from '@/features/sidebar/use-is-mobile';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from '../database-context';
import { DateNav } from '../date-nav';
import { addDays } from '../dates';
import { GroupLabel } from '../group/group-label';
import { useCollapsedGroups, useGroups } from '../group/use-groups';
import { useRowMoves } from '../group/use-row-moves';
import type { LayoutProps } from '../layouts';
import { useSchedule } from '../use-schedule';
import { Backdrop } from './backdrop';
import { type Line, LINE_HEIGHT, toLines, visibleSlice } from './lines';
import { ScaleMenu } from './scale-menu';
import { daysFrom, SCALES } from './scales';
import { TableCells, TableHeader, useTableColumns } from './table-panel';
import { TimeHeader } from './time-header';
import { ClickableTrack, TimelineTrack } from './timeline-bar';
import { useTimelineAxis, useViewport } from './use-timeline-scroll';
import { useViewChoice } from './use-view-choice';

const HEADER_HEIGHT = 60;
const TOGGLE_WIDTH = 28;
/** Sahifa ustunining chap chekkasi: jadval ham, "New" ham sarlavha ostida turadi. */
const GUTTER = { mobile: 24, desktop: 96 };

export function TimelineView({
  rows,
  today,
  newRow,
  onRowNamed,
  openRowId,
  onOpenRow,
  onFilterAdded,
  onAddRow,
}: LayoutProps) {
  const { view } = useDatabaseContext();
  const isMobile = useIsMobile();
  const gutter = isMobile ? GUTTER.mobile : GUTTER.desktop;
  const [scale, setScale] = useViewChoice('timelineScale');
  const [showTable, setShowTable] = useViewChoice('showTable');
  const { collapsed, toggle } = useCollapsedGroups();
  const groups = useGroups(rows);
  const { property } = groups;
  const moves = useRowMoves({ groups: groups.all, property });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const schedule = useSchedule(rows);

  const { scroller, viewport, measure } = useViewport();
  const table = useTableColumns(viewport.width);
  const tableWidth = showTable ? gutter + table.width : 0;
  const { dayWidth, step } = SCALES[scale];
  const axis = useTimelineAxis({ scroller, viewport, today, dayWidth, tableWidth });

  const lines = toLines({
    groups: groups.shown,
    property,
    collapsed,
    canAdd: onAddRow !== undefined,
  });
  const [from, to] = visibleSlice(viewport.top, viewport.height, lines.length);
  const days = daysFrom(addDays(axis.firstDay, -2), Math.ceil(axis.area / dayWidth) + 4);
  const markedId = schedule.draggedId ?? hoveredId;
  const marked = rows.find(({ page }) => page.id === markedId);

  const contentOf = (line: Line): { left: ReactNode; track: ReactNode } => {
    if (line.kind === 'group') {
      const { group, isCollapsed } = line;
      const Icon = isCollapsed ? ChevronRight : ChevronDown;
      const left = (
        <button
          type="button"
          aria-expanded={!isCollapsed}
          className="bg-background hover:bg-secondary flex h-7 items-center gap-1.5 rounded-md px-1.5 text-sm font-medium whitespace-nowrap"
          onClick={() => toggle(group.key)}
        >
          <Icon className="size-4" />
          {property && <GroupLabel group={group} property={property} />}
          <span className="text-muted-foreground font-normal">{group.rows.length}</span>
        </button>
      );
      return { left, track: null };
    }
    if (line.kind === 'new') {
      const { values } = line;
      const { valuesOn } = schedule;
      const left = (
        <button
          type="button"
          className="text-muted-foreground hover:bg-secondary bg-background flex h-7 items-center gap-1.5 rounded-md px-2 text-sm"
          // Jadval yopiq bo'lsa nomini yozadigan katak yo'q: sahifaning o'zi ochiladi
          onClick={() => onAddRow?.({ values, open: !showTable })}
        >
          <Plus className="size-4" /> New
        </button>
      );
      const track = valuesOn && (
        <ClickableTrack
          axis={axis}
          dayWidth={dayWidth}
          label="+"
          onPick={(day) =>
            onAddRow?.({
              values: { ...values, ...valuesOn({ start: day, end: null }) },
              open: true,
            })
          }
        />
      );
      return { left, track };
    }
    const { row } = line;
    const { id } = row.page;
    const left = showTable && (
      <TableCells
        row={row}
        columns={table.columns}
        isNaming={newRow?.id === id && newRow.isNaming}
        onNamed={onRowNamed}
        onOpen={() => onOpenRow(id)}
        handleProps={
          onAddRow && can(row.page, 'content')
            ? moves.itemProps({ group: line.group.key, id })
            : undefined
        }
      />
    );
    const track = (
      <TimelineTrack
        row={row}
        schedule={schedule}
        axis={axis}
        dayWidth={dayWidth}
        tableWidth={tableWidth}
        isOpen={openRowId === id}
        onOpen={() => onOpenRow(id)}
        onHover={(isOver) => setHoveredId(isOver ? id : null)}
      />
    );
    return { left, track };
  };

  return (
    <div className="relative -mx-6 border-b sm:-mx-24">
      <div className="bg-background absolute top-1 right-3 z-40 flex items-center pl-2">
        <ScaleMenu scale={scale} onChange={setScale} />
        <DateNav
          unit={scale}
          onGo={(way) => (way ? axis.scrollByDays(way * step) : axis.scrollToDay(today))}
        />
      </div>
      {!showTable && (
        <div
          className="bg-background absolute top-0 left-0 z-40 flex h-8 items-center justify-end"
          style={{ width: gutter + TOGGLE_WIDTH }}
        >
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Show table"
            className="text-muted-foreground"
            onClick={() => setShowTable(true)}
          >
            <ChevronsRight />
          </Button>
        </div>
      )}
      <div
        ref={scroller}
        role={showTable ? 'table' : 'region'}
        aria-label={view.name}
        tabIndex={0}
        className="max-h-[calc(100dvh-7rem)] min-h-60 overflow-auto overscroll-x-contain outline-none"
        data-inset-left={tableWidth}
        onScroll={() => {
          measure();
          axis.rememberFocus();
        }}
      >
        <div
          className="relative"
          style={{
            width: tableWidth + axis.width,
            height: HEADER_HEIGHT + (lines.length + 1) * LINE_HEIGHT,
          }}
        >
          <div
            role={showTable ? 'row' : undefined}
            className="bg-background sticky top-0 z-30 flex border-b"
            style={{ height: HEADER_HEIGHT }}
          >
            {showTable && (
              <div
                className="bg-background sticky left-0 z-10 flex shrink-0 items-stretch pt-6"
                style={{ width: tableWidth, paddingLeft: gutter }}
              >
                <TableHeader
                  columns={table.columns}
                  onResize={table.onResize}
                  onFilterAdded={onFilterAdded}
                  onHide={() => setShowTable(false)}
                />
              </div>
            )}
            <TimeHeader
              days={days}
              today={today}
              axis={axis}
              dayWidth={dayWidth}
              tableWidth={tableWidth}
              labelLeft={showTable ? tableWidth + 8 : gutter + TOGGLE_WIDTH}
              marked={marked && schedule.valueOf(marked)}
            />
          </div>
          <div className="absolute inset-x-0 bottom-0" style={{ top: HEADER_HEIGHT }}>
            <Backdrop days={days} axis={axis} dayWidth={dayWidth} tableWidth={tableWidth} />
            {showTable && (
              <div
                aria-hidden
                className="bg-background sticky left-0 z-[1] h-full"
                style={{ width: tableWidth }}
              />
            )}
            {lines.slice(from, to).map((line, index) => {
              const { left, track } = contentOf(line);
              const item = line.kind === 'row' && { group: line.group.key, id: line.row.page.id };
              const marker = item && moves.markerOf(item);
              return (
                <div
                  key={line.key}
                  className="group/row absolute inset-x-0 flex"
                  style={{ top: (from + index) * LINE_HEIGHT, height: LINE_HEIGHT }}
                  {...moves.groupProps(line.group.key)}
                  {...(item && moves.dropProps(item))}
                >
                  <div
                    role={showTable ? 'row' : undefined}
                    className={cn(
                      'sticky left-0 z-20 shrink-0',
                      showTable && 'bg-background',
                      marker === 'before' && 'shadow-[inset_0_2px_var(--primary)]',
                      marker === 'after' && 'shadow-[inset_0_-2px_var(--primary)]',
                    )}
                    style={{ width: tableWidth }}
                  >
                    <div className="absolute inset-y-0 flex items-center" style={{ left: gutter }}>
                      {left}
                    </div>
                  </div>
                  {track}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {moves.sortDialog}
    </div>
  );
}
