import type { AccessLevel, PageDto } from '@nova/shared';

export type Level = { value: AccessLevel; label: string; description: string };

const LEVELS: Level[] = [
  { value: 'full', label: 'Full access', description: 'Edit, and share with others' },
  { value: 'edit', label: 'Can edit', description: 'Edit, but not share with others' },
  {
    value: 'content',
    label: 'Can edit content',
    description: 'Edit pages, but not the database’s views or structure',
  },
  { value: 'view', label: 'Can view', description: 'Read only' },
];

/** "Can edit content" faqat database'da ma'noli; boshqa joyda faqat allaqachon berilgan bo'lsa ko'rinadi. */
export const levelsFor = ({ kind }: Pick<PageDto, 'kind'>, current?: AccessLevel): Level[] =>
  LEVELS.filter(({ value }) => value !== 'content' || kind === 'database' || current === value);

export const levelOf = (level: AccessLevel): Level => LEVELS.find(({ value }) => value === level)!;
export const levelLabel = (level: AccessLevel): string => levelOf(level).label;
