import type { OPEN_MODES, RowValues, ViewLayout } from '@nova/shared';
import {
  Calendar,
  Columns3,
  LayoutGrid,
  List,
  type LucideIcon,
  SquareChartGantt,
  Table2,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { BoardSettings } from './board/board-settings';
import { BoardView } from './board/board-view';
import { CalendarSettings } from './calendar/calendar-settings';
import { CalendarView } from './calendar/calendar-view';
import { GallerySettings } from './gallery/gallery-settings';
import { GalleryView } from './gallery/gallery-view';
import { ListView } from './list/list-view';
import type { Row } from './rows';
import { ListSettings } from './settings/list-settings';
import { TableView } from './table-view';
import { TimelineSettings } from './timeline/timeline-settings';
import { TimelineView } from './timeline/timeline-view';

/** Hozirgina yaratilgan qator; `isNaming`: nomi hali yozilyapti */
export type NewRow = { id: string; isNaming: boolean };

/** Hamma ko'rinishlar bir xil ma'lumot oladi: filtr, qidiruv va saralash allaqachon qo'llangan. */
export type LayoutProps = {
  rows: Row[];
  /** `YYYY-MM-DD`, mahalliy */
  today: string;
  newRow: NewRow | null;
  onRowNamed: () => void;
  openRowId: string | null;
  /** `mode` berilmasa ko'rinish sozlamasidagidek */
  onOpenRow: (id: string, mode?: (typeof OPEN_MODES)[number]) => void;
  onFilterAdded: (filterId: string) => void;
  /** Berilmasa qator qo'shib ham, tartiblab ham bo'lmaydi. `values`: guruhi yoki kuni */
  onAddRow?: (options?: { values?: RowValues; atStart?: boolean; open?: boolean }) => void;
};

export const LAYOUTS: Record<
  ViewLayout,
  {
    icon: LucideIcon;
    Component: ComponentType<LayoutProps>;
    /** Layout bo'limida shu ko'rinishga xos sozlamalar */
    Settings?: ComponentType;
  }
> = {
  table: { icon: Table2, Component: TableView, Settings: ListSettings },
  board: { icon: Columns3, Component: BoardView, Settings: BoardSettings },
  timeline: { icon: SquareChartGantt, Component: TimelineView, Settings: TimelineSettings },
  calendar: { icon: Calendar, Component: CalendarView, Settings: CalendarSettings },
  list: { icon: List, Component: ListView, Settings: ListSettings },
  gallery: { icon: LayoutGrid, Component: GalleryView, Settings: GallerySettings },
};
