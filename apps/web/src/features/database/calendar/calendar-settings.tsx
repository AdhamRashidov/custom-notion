'use client';

import type { CALENDAR_RANGES } from '@nova/shared';
import { useDatabaseContext } from '../database-context';
import { ChoiceRow, SwitchRow } from '../settings/controls';
import { DateByOption, OpenInOption } from '../settings/view-options';

const RANGE_NAMES: [(typeof CALENDAR_RANGES)[number], string][] = [
  ['month', 'Month'],
  ['week', 'Week'],
];

export function CalendarSettings() {
  const { view, actions } = useDatabaseContext();
  return (
    <>
      <DateByOption label="Show calendar by" />
      <ChoiceRow
        label="Show calendar as"
        value={view.calendarRange}
        options={RANGE_NAMES}
        onChange={(calendarRange) => actions.configureView({ calendarRange })}
      />
      <SwitchRow
        label="Show weekends"
        checked={view.showWeekends}
        onChange={(showWeekends) => actions.configureView({ showWeekends })}
      />
      <OpenInOption />
    </>
  );
}
