import type { Property } from '@nova/shared';
import { Square, SquareCheck } from 'lucide-react';
import type { CSSProperties } from 'react';
import { OptionPill } from '../option-pill';
import { PropertyIcon } from '../property-types';
import type { Group } from './group';

type Props = { group: Group; property: Property };

export function GroupLabel({ group, property }: Props) {
  if (group.option) return <OptionPill option={group.option} />;
  const isChecked = property.type === 'checkbox' ? group.value === true : undefined;
  const Checkbox = isChecked ? SquareCheck : Square;
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
      {isChecked !== undefined && <Checkbox className="size-4 shrink-0 opacity-60" />}
      {group.value === null && <PropertyIcon type={property.type} />}
      <span className="truncate">{group.label}</span>
    </span>
  );
}

/** Ustun foni, kataklarning hoshiyasi va matni guruh rangidan olinadi: `--ink`, `--tint`, `--edge`. */
export function groupColors({ option }: Group, isColored: boolean): CSSProperties {
  const ink = `var(--option-${isColored ? (option?.color ?? 'gray') : 'gray'}-ink)`;
  const mix = (percent: number) => `color-mix(in srgb, ${ink} ${percent}%, transparent)`;
  return {
    '--ink': ink,
    '--tint': isColored ? mix(6) : 'transparent',
    '--edge': mix(18),
  } as CSSProperties;
}
