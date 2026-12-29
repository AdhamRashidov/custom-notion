import { useDatabaseContext } from '../database-context';
import { SwitchRow } from '../settings/controls';
import { CardOptions, GroupByOption, OpenInOption, WrapOption } from '../settings/view-options';

export function BoardSettings() {
  const { view, actions } = useDatabaseContext();
  return (
    <>
      <WrapOption />
      <GroupByOption />
      <SwitchRow
        label="Color columns"
        checked={view.colorColumns}
        onChange={(colorColumns) => actions.configureView({ colorColumns })}
      />
      <OpenInOption />
      <CardOptions />
    </>
  );
}
