import type { PersonHere } from '@nova/shared';
import { Initial } from '@/components/initial';
import { cn } from '@/lib/utils';

const COLORS = ['blue', 'green', 'purple', 'orange', 'pink', 'yellow', 'brown', 'red'];

/** Odamning rangi hamma ekranda bir xil: ismi bir xil harfdan boshlanganlar adashmaydi. */
function colorOf(userId: string): string {
  const sum = [...userId].reduce((total, char) => total + char.charCodeAt(0), 0);
  return `var(--option-${COLORS[sum % COLORS.length]})`;
}

type Props = { person: Pick<PersonHere, 'userId' | 'name'>; className?: string };

export function PersonAvatar({ person, className }: Props) {
  return (
    <span
      className={cn('ring-background flex rounded-full ring-2', className)}
      style={{ backgroundColor: colorOf(person.userId) }}
    >
      <Initial name={person.name} className="size-full rounded-full bg-transparent" />
    </span>
  );
}
