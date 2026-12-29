import { type FileDto, fileKind } from '@nova/shared';
import { File as FileIcon } from 'lucide-react';
import { fileSrc } from '@/features/files/file-url';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from '../database-context';

export function FileThumb({ file, className }: { file: FileDto; className?: string }) {
  if (fileKind(file.mime) !== 'image') {
    return <FileIcon aria-hidden className={cn('text-muted-foreground size-4', className)} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={fileSrc(file.id)}
      alt={file.name}
      loading="lazy"
      draggable={false}
      className={cn('h-5 w-auto max-w-20 rounded-sm border object-cover', className)}
    />
  );
}

/** Katakda: rasmlar kichraytirilgan, qolgan fayllar nomi bilan. */
export function FileThumbs({ ids, wrap }: { ids: string[]; wrap: boolean }) {
  const { files } = useDatabaseContext();
  return (
    <span className={cn('flex min-w-0 gap-1.5 overflow-hidden', wrap && 'flex-wrap')}>
      {ids.flatMap((id) => {
        const file = files[id];
        if (!file) return [];
        return fileKind(file.mime) === 'image' ? (
          <FileThumb key={id} file={file} className="shrink-0" />
        ) : (
          <span key={id} className="bg-secondary max-w-40 truncate rounded-sm px-1.5">
            {file.name}
          </span>
        );
      })}
    </span>
  );
}
