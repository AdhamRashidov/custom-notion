'use client';

import type { FileDto, Property } from '@nova/shared';
import { Download, GripVertical, X } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { fileSrc } from '@/features/files/file-url';
import { UploadButton } from '@/features/files/upload-button';
import { UploadStatus } from '@/features/files/upload-status';
import { useUploads } from '@/features/files/uploads';
import { can } from '@/features/pages/page-permissions';
import { pageTitle } from '@/features/pages/page-tree';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from '../database-context';
import { EditableCell } from '../property-cell';
import { placeInList } from '../group/group';
import { cellValue, type Row } from '../rows';
import { useDrag } from '../use-drag';
import { ValueDisplay } from '../value-display';
import { FileThumb } from './file-thumbs';
import { useRowFiles } from './use-row-files';

type Props = { property: Property; row: Row; wrap: boolean };

/** Ko'ruvchi ham ochadi: fayllarni ochish va yuklab olish uchun, o'zgartira olmaydi. */
export function FilesCell({ property, row, wrap }: Props) {
  const value = cellValue(property, row);
  return (
    <EditableCell
      label={`${property.name} of ${pageTitle(row.page)}`}
      display={<ValueDisplay property={property} value={value} wrap={wrap} />}
      editorClassName="p-0"
      editor={() => <FilesEditor property={property} row={row} />}
    />
  );
}

function FilesEditor({ property, row }: Omit<Props, 'wrap'>) {
  const { files } = useDatabaseContext();
  const { uploadKeys, upload, save } = useRowFiles(property, row.page);
  const uploads = useUploads();
  const canEdit = can(row.page, 'content');
  const value = cellValue(property, row);
  const ids = Array.isArray(value) ? value.filter((id) => files[id]) : [];
  const move = (id: string, afterId: string | null) => {
    const others = ids.filter((other) => other !== id);
    save(others.toSpliced(afterId ? others.indexOf(afterId) + 1 : 0, 0, id));
  };
  const drag = useDrag({
    onDrop: ({ id }, target) => {
      const afterId = placeInList(ids, ids, id, target);
      if (afterId !== undefined) move(id, afterId);
    },
  });
  return (
    <div className="flex w-72 flex-col gap-1 p-1.5 text-sm">
      {ids.length === 0 && uploadKeys.length === 0 && (
        <p className="text-muted-foreground px-1.5 py-1">No files yet</p>
      )}
      <ul className="max-h-72 overflow-y-auto" {...drag.groupProps(property.id)}>
        {ids.map((id, i) => (
          <FileRow
            key={id}
            file={files[id]!}
            marker={drag.markerOf({ group: property.id, id })}
            {...drag.dropProps({ group: property.id, id })}
            handleProps={
              canEdit
                ? {
                    ...drag.itemProps({ group: property.id, id }),
                    onKeyDown: ({ key }) => {
                      if (key === 'ArrowUp' && i > 0) move(id, ids[i - 2] ?? null);
                      if (key === 'ArrowDown' && i < ids.length - 1) move(id, ids[i + 1]!);
                    },
                  }
                : undefined
            }
            onRemove={canEdit ? () => save(ids.filter((other) => other !== id)) : undefined}
          />
        ))}
      </ul>
      {uploadKeys.map(
        (key) => uploads[key] && <UploadStatus key={key} uploadKey={key} upload={uploads[key]} />,
      )}
      {canEdit && <UploadButton multiple onFiles={upload} />}
    </div>
  );
}

type FileRowProps = {
  file: FileDto;
  marker?: 'before' | 'after';
  handleProps?: ComponentProps<'button'>;
  onRemove?: () => void;
} & ComponentProps<'li'>;

function FileRow({ file, marker, handleProps, onRemove, ...props }: FileRowProps) {
  const { id, name } = file;
  return (
    <li
      className={cn(
        'hover:bg-accent flex items-center gap-1 rounded-md pr-1',
        marker === 'before' && 'shadow-[inset_0_2px_var(--primary)]',
        marker === 'after' && 'shadow-[inset_0_-2px_var(--primary)]',
      )}
      {...props}
    >
      {handleProps && (
        <button
          type="button"
          aria-label={`Reorder ${name}`}
          className="text-muted-foreground cursor-grab py-1.5"
          {...handleProps}
        >
          <GripVertical className="size-4" />
        </button>
      )}
      <a
        href={fileSrc(id)}
        target="_blank"
        rel="noopener noreferrer"
        draggable={false}
        className="flex min-w-0 flex-1 items-center gap-2 py-1.5 pl-1"
      >
        <FileThumb file={file} className="shrink-0" />
        <span className="truncate">{name}</span>
      </a>
      <Button asChild variant="ghost" size="icon-xs">
        <a href={fileSrc(id, { download: true })} download aria-label={`Download ${name}`}>
          <Download />
        </a>
      </Button>
      {onRemove && (
        <Button variant="ghost" size="icon-xs" aria-label={`Remove ${name}`} onClick={onRemove}>
          <X />
        </Button>
      )}
    </li>
  );
}
