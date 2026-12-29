import { coverName, isFileId, type PageDto } from '@nova/shared';
import type { ComponentProps } from 'react';
import { fileSrc, mediaSrc } from '@/features/files/file-url';
import { cn } from '@/lib/utils';

/** Muqova rasmining manzili; galereyadagi rang yoki muqovasiz sahifada null. */
export const coverSrc = (cover: string | null, options?: { download: boolean }): string | null => {
  if (!cover || coverName(cover)) return null;
  return isFileId(cover) ? fileSrc(cover, options) : mediaSrc(cover, options);
};

type Props = Omit<ComponentProps<'img'>, 'src'> & {
  page: Pick<PageDto, 'cover' | 'coverPosition'>;
};

/** Sahifa muqovasi: berilgan joyni to'ldiradi. Sahifa tepasida ham, Gallery kartasida ham shu. */
export function CoverImage({ page: { cover, coverPosition }, className, ...props }: Props) {
  const src = coverSrc(cover);
  const shape = cn('block size-full', className);
  if (src) {
    return (
      // Fayl kirish huquqi bilan beriladi: `next/image` uni foydalanuvchi nomidan ololmaydi
      // eslint-disable-next-line @next/next/no-img-element
      <img
        alt=""
        draggable={false}
        {...props}
        src={src}
        className={cn('object-cover', shape)}
        style={{ objectPosition: `center ${coverPosition}%` }}
      />
    );
  }
  const name = cover && coverName(cover);
  return name ? <span className={shape} style={{ background: `var(--cover-${name})` }} /> : null;
}
