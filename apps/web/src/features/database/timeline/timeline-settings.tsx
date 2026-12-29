'use client';

import { useDatabaseContext } from '../database-context';
import { ChoiceRow, SwitchRow } from '../settings/controls';
import { DateByOption, OpenInOption } from '../settings/view-options';
import { SCALE_OPTIONS } from './scales';

export function TimelineSettings() {
  const { view, actions } = useDatabaseContext();
  return (
    <>
      <DateByOption label="Show timeline by" />
      <ChoiceRow
        label="Show timeline as"
        value={view.timelineScale}
        options={SCALE_OPTIONS}
        onChange={(timelineScale) => actions.configureView({ timelineScale })}
      />
      <SwitchRow
        label="Show table"
        checked={view.showTable}
        onChange={(showTable) => actions.configureView({ showTable })}
      />
      <OpenInOption />
    </>
  );
}
