import { isFileId, type PageDto } from '@nova/shared';
import { FileText, Table2 } from 'lucide-react';
import { fileSrc } from '@/features/files/file-url';
import { cn } from '@/lib/utils';

type Props = { page: Pick<PageDto, 'icon' | 'kind'>; className?: string };

export const isImageIcon = (icon: string | null) => icon !== null && isFileId(icon);

/** Emoji yoki yuklangan rasm; o'lchamini chaqiruvchi `font-size` bilan beradi. */
export const IconContent = ({ icon }: { icon: string }) =>
  isImageIcon(icon) ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={fileSrc(icon)}
      alt=""
      draggable={false}
      className="inline-block size-[1.15em] rounded-[0.15em] object-cover align-middle"
    />
  ) : (
    icon
  );

export function PageIcon({ page: { icon, kind }, className }: Props) {
  const Icon = kind === 'database' ? Table2 : FileText;
  if (!icon)
    return <Icon aria-hidden className={cn('size-[18px] shrink-0 opacity-70', className)} />;
  return (
    <span
      aria-hidden
      className={cn('w-[18px] shrink-0 text-center text-[15px] leading-none', className)}
    >
      <IconContent icon={icon} />
    </span>
  );
}
