import { FileText } from 'lucide-react';
import { cn } from '@/lib/utils';

export function PageIcon({ icon, className }: { icon: string | null; className?: string }) {
  if (!icon)
    return <FileText aria-hidden className={cn('size-[18px] shrink-0 opacity-70', className)} />;
  return (
    <span
      aria-hidden
      className={cn('w-[18px] shrink-0 text-center text-[15px] leading-none', className)}
    >
      {icon}
    </span>
  );
}
