'use client';

import {
  CARD_PREVIEWS,
  CARD_SIZES,
  isDateType,
  OPEN_MODES,
  TITLE_ID,
  type ViewSettings,
} from '@nova/shared';
import { useDatabaseContext } from '../database-context';
import { ChoiceRow, SettingsRow, SwitchRow } from './controls';

type Names<T extends string> = readonly (readonly [T, string])[];
const named = <T extends string>(values: readonly T[], names: Record<T, string>): Names<T> =>
  values.map((value) => [value, names[value]] as const);

export const OPEN_MODE_NAMES = named(OPEN_MODES, {
  side: 'Side peek',
  center: 'Center peek',
  full: 'Full page',
});
const SIZE_NAMES = named(CARD_SIZES, { small: 'Small', medium: 'Medium', large: 'Large' });
const PREVIEW_NAMES = named(CARD_PREVIEWS, {
  none: 'None',
  cover: 'Page cover',
  content: 'Page content',
});

export function WrapOption() {
  const { properties, view, actions } = useDatabaseContext();
  const ids = [TITLE_ID, ...(view.layout === 'table' ? properties.map(({ id }) => id) : [])];
  const isOn = ids.every((id) => view.wrapped.includes(id));
  return (
    <SwitchRow
      label="Wrap all content"
      checked={isOn}
      onChange={(checked) => actions.configureView({ wrapped: checked ? ids : [] })}
    />
  );
}

export function GroupByOption() {
  const { properties, view, openSettings } = useDatabaseContext();
  const name = properties.find(({ id }) => id === view.groupBy)?.name ?? 'None';
  return <SettingsRow label="Group by" value={name} onClick={() => openSettings('group')} />;
}

export function DateByOption({ label }: { label: string }) {
  const { properties, view, actions } = useDatabaseContext();
  return (
    <ChoiceRow
      label={label}
      value={view.dateBy}
      options={properties.filter((p) => isDateType(p.type)).map((p) => [p.id, p.name] as const)}
      onChange={(dateBy) => actions.configureView({ dateBy })}
    />
  );
}

export function OpenInOption() {
  const { view, actions } = useDatabaseContext();
  return (
    <ChoiceRow
      label="Open pages in"
      value={view.openIn}
      options={OPEN_MODE_NAMES}
      onChange={(openIn) => actions.configureView({ openIn })}
    />
  );
}

export function CardOptions() {
  const { view, actions } = useDatabaseContext();
  const set = (changes: Partial<ViewSettings>) => actions.configureView(changes);
  return (
    <>
      <ChoiceRow
        label="Card preview"
        value={view.cardPreview}
        options={PREVIEW_NAMES}
        onChange={(cardPreview) => set({ cardPreview })}
      />
      <ChoiceRow
        label="Card size"
        value={view.cardSize}
        options={SIZE_NAMES}
        onChange={(cardSize) => set({ cardSize })}
      />
      {view.cardPreview !== 'none' && (
        <SwitchRow
          label="Fit media"
          checked={view.fitImage}
          onChange={(fitImage) => set({ fitImage })}
        />
      )}
    </>
  );
}
