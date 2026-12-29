'use client';

import { PAGE_TITLE_MAX, type PageDto } from '@nova/shared';
import { PageIcon } from '@/features/pages/page-icon';
import { pageTitle } from '@/features/pages/page-tree';
import { useUpdatePage } from '@/features/pages/use-pages';
import { cn } from '@/lib/utils';
import { TextEditor } from '../text-editor';

type Props = { page: PageDto; wrap: boolean; showIcon?: boolean; className?: string };

export function CardTitle({ page, wrap, showIcon = page.icon !== null, className }: Props) {
  return (
    <span
      className={cn('flex min-w-0 items-start gap-1.5 text-sm leading-5 font-medium', className)}
    >
      {showIcon && <PageIcon page={page} className="mt-0.5" />}
      <span
        className={cn(
          'min-w-0',
          wrap ? 'wrap-break-word' : 'truncate',
          !page.title && 'opacity-40',
        )}
      >
        {pageTitle(page)}
      </span>
    </span>
  );
}

/** Kartaning o'zida yoziladigan nom: Enter va tashqariga bosish saqlaydi, Escape bekor qiladi. */
export function CardTitleEditor({ page, onDone }: { page: PageDto; onDone: () => void }) {
  const { edit, save } = useUpdatePage(page);
  return (
    <div
      className="pointer-events-auto -mx-2 -my-2 font-medium"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault(); // yon oyna ochiq qoladi
        onDone();
      }}
    >
      <TextEditor
        label={`Name of ${pageTitle(page)}`}
        initial={page.title}
        maxLength={PAGE_TITLE_MAX}
        onClose={onDone}
        onSave={(title) => {
          edit({ title: title.replaceAll('\n', ' ') });
          save();
        }}
      />
    </div>
  );
}
