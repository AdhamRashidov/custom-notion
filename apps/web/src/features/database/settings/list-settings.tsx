import { GroupByOption, OpenInOption, WrapOption } from './view-options';

/** Table va List uchun bir xil. */
export function ListSettings() {
  return (
    <>
      <WrapOption />
      <GroupByOption />
      <OpenInOption />
    </>
  );
}
