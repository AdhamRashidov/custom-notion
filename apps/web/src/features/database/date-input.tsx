'use client';

import type { ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { useDraft } from '@/hooks/use-draft';

type Props = {
  label: string;
  type?: 'date' | 'time';
  value: string;
  onCommit: (value: string) => void;
} & Pick<ComponentProps<typeof Input>, 'className'>;

/**
 * Sana yoki vaqt. Yozib bo'lingach saqlanadi: "2026" terilayotganda "0002" ham to'g'ri sana, uni
 * saqlash qatorni filtrdan yo'qotardi. `key` boshqa joydan (kalendar) kelgan qiymatni ko'rsatadi.
 */
export const DateInput = (props: Props) => <DraftDateInput key={props.value} {...props} />;

function DraftDateInput({ label, type = 'date', value, onCommit, className }: Props) {
  const { text, setText, save } = useDraft(value, (next) => {
    if (next) onCommit(next);
  });
  return (
    <Input
      type={type}
      aria-label={label}
      max={type === 'date' ? '9999-12-31' : undefined}
      className={className}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => event.key === 'Enter' && save()}
    />
  );
}
