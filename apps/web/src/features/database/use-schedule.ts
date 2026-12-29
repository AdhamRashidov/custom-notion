import type { DatabaseViewDto, DateValue, Property, RowValues } from '@nova/shared';
import { can } from '@/features/pages/page-permissions';
import { useDatabaseContext } from './database-context';
import { cellValue, type Row } from './rows';
import { useDateDrag } from './use-date-drag';

/** "New" tugmasi Calendar va Timeline'da bugungi sana bilan ochadi, aks holda sahifa ko'rinmay qolardi. */
export function todayValue(
  { layout, dateBy }: DatabaseViewDto,
  properties: Property[],
  today: string,
): RowValues {
  const isDated = layout === 'calendar' || layout === 'timeline';
  const property = properties.find(({ id }) => id === dateBy);
  return isDated && property?.type === 'date' ? { [property.id]: { start: today, end: null } } : {};
}

export type DatedRow = { row: Row; value: DateValue };

/** Ko'rinish tanlagan sana ustuni bo'yicha qatorlar va ularni surish. Calendar va Timeline uchun. */
export function useSchedule(rows: Row[]) {
  const { properties, view, actions, rows: allRows } = useDatabaseContext();
  const property = properties.find(({ id }) => id === view.dateBy);
  const canSchedule = property?.type === 'date';

  const storedOf = (row: Row | undefined) =>
    property && row ? (cellValue(property, row) as DateValue | undefined) : undefined;
  const find = (id: string) => allRows.find((row) => row.page.id === id);
  const setDate = (id: string, value: DateValue) => {
    const row = find(id);
    if (row && property) actions.setValue(row.page, property.id, value);
  };
  const { preview, begin } = useDateDrag((id) => storedOf(find(id)), setDate);

  const valueOf = (row: Row) => (preview?.id === row.page.id ? preview.value : storedOf(row));
  const dated = rows.flatMap((row): DatedRow[] => {
    const value = valueOf(row);
    return value ? [{ row, value }] : [];
  });

  return {
    property,
    dated,
    undated: rows.filter((row) => !valueOf(row)),
    valueOf,
    setDate,
    begin,
    /** Hozir surilayotgan qator */
    draggedId: preview && !preview.isDropped ? preview.id : null,
    /** Yaratilgan vaqt kabi ustunlar o'zgarmaydi */
    canMove: (row: Row) => canSchedule && can(row.page, 'content'),
    /** Yangi qatorga shu sanani beradi; sana ustuni o'zgarmas bo'lsa null */
    valuesOn: canSchedule ? (value: DateValue): RowValues => ({ [property.id]: value }) : null,
  };
}

export type Schedule = ReturnType<typeof useSchedule>;
