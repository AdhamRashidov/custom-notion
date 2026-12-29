import {
  type MoveOptionInput,
  type Property,
  type PropertyOption,
  STATUS_GROUPS,
  type StatusGroup,
} from '@nova/shared';

export const STATUS_GROUP_LABELS: [group: StatusGroup, label: string][] = [
  ['todo', 'To-do'],
  ['in_progress', 'In progress'],
  ['complete', 'Complete'],
];

export type OptionGroup = { group: StatusGroup | undefined; options: PropertyOption[] };

/** Status'da uch guruh (bo'shlari ham), Select'da bitta umumiy ro'yxat. */
export const optionGroups = ({ type, options }: Property): OptionGroup[] =>
  type === 'status'
    ? STATUS_GROUPS.map((group) => ({
        group,
        options: options.filter((o) => (o.group ?? 'todo') === group),
      }))
    : [{ group: undefined, options }];

/** Sudrab tashlangan joy: variantning yoki guruh sarlavhasining (`group`) ustidan. */
export function dropPlace(
  property: Property,
  id: string,
  target: { id: string; after: boolean },
): MoveOptionInput {
  for (const { group, options } of optionGroups(property)) {
    const others = options.filter((o) => o.id !== id);
    const index = others.findIndex((o) => o.id === target.id);
    if (index === -1) continue;
    return { group, afterId: others[target.after ? index : index - 1]?.id ?? null };
  }
  return { group: STATUS_GROUPS.find((group) => group === target.id), afterId: null };
}

/** Klaviaturadan bir qadam; guruh chetida qo'shni guruhga o'tadi. */
export function stepPlace(property: Property, id: string, step: 1 | -1): MoveOptionInput | null {
  const groups = optionGroups(property);
  const at = groups.findIndex(({ options }) => options.some((o) => o.id === id));
  const { group, options } = groups[at]!;
  const index = options.findIndex((o) => o.id === id);
  if (options[index + step]) {
    return { group, afterId: options[step === 1 ? index + 1 : index - 2]?.id ?? null };
  }
  const next = groups[at + step];
  return next
    ? { group: next.group, afterId: step === 1 ? null : (next.options.at(-1)?.id ?? null) }
    : null;
}
