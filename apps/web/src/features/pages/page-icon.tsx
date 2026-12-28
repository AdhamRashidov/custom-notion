import type { PageDto } from '@nova/shared';
import { FileText, Table2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type Props = { page: Pick<PageDto, 'icon' | 'kind'>; className?: string };

export function PageIcon({ page: { icon, kind }, className }: Props) {
  const Icon = kind === 'database' ? Table2 : FileText;
  if (!icon)
    return <Icon aria-hidden className={cn('size-[18px] shrink-0 opacity-70', className)} />;
  return (
    <span
      aria-hidden
      className={cn('w-[18px] shrink-0 text-center text-[15px] leading-none', className)}
    >
      {icon}
    </span>
  );
}
