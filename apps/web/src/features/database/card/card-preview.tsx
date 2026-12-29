import type { PageDto, PreviewBlock } from '@nova/shared';
import { mediaSrc } from '@/features/files/file-url';
import { CoverImage } from '@/features/pages/cover-image';
import { cn } from '@/lib/utils';

type Props = {
  page: PageDto;
  /** Sahifaning boshi; bo'lmasa muqovasi ko'rinadi */
  content?: PreviewBlock[];
  fit: boolean;
  className: string;
};

/** Karta tepasi: sahifaning matni yoki muqovasi. */
export function CardPreview({ page, content, fit, className }: Props) {
  return (
    <div className={cn('bg-muted/50 overflow-hidden rounded-t-[10px] border-b', className)}>
      {content?.length ? (
        <Content blocks={content} fit={fit} />
      ) : (
        <CoverImage page={page} loading="lazy" className={cn(fit && 'object-contain')} />
      )}
    </div>
  );
}

const MARKERS: Record<string, string> = {
  bulletListItem: '•',
  numberedListItem: '•',
  toggleListItem: '▸',
};

function Content({ blocks, fit }: { blocks: PreviewBlock[]; fit: boolean }) {
  // Notion kabi: rasm bilan boshlangan sahifada butun joyni o'sha rasm egallaydi
  const [first] = blocks;
  const image = first?.url && mediaSrc(first.url);
  if (image) return <Picture src={image} className={cn('size-full', fit && 'object-contain')} />;
  return (
    <div aria-hidden className="text-muted-foreground flex flex-col gap-1 p-2.5 text-xs">
      {blocks.map((block, index) => (
        <Line key={index} block={block} />
      ))}
    </div>
  );
}

function Line({ block: { type, text, url, checked } }: { block: PreviewBlock }) {
  const src = url && mediaSrc(url);
  if (src) return <Picture src={src} className="max-h-24 rounded-sm" />;
  const marker = checked === undefined ? MARKERS[type] : checked ? '☑' : '☐';
  return (
    <p
      className={cn(
        'flex gap-1.5 wrap-anywhere',
        type === 'heading' && 'text-foreground text-sm font-semibold',
        type === 'quote' && 'border-l-2 border-current pl-1.5',
        type === 'codeBlock' && 'font-mono whitespace-pre-wrap',
        checked && 'line-through opacity-70',
      )}
    >
      {marker && <span>{marker}</span>}
      {text}
    </p>
  );
}

const Picture = ({ src, className }: { src: string; className: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img
    src={src}
    alt=""
    loading="lazy"
    draggable={false}
    className={cn('object-cover', className)}
  />
);
