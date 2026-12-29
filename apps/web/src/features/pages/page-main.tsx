'use client';

import type { PageDto } from '@nova/shared';
import { DatabaseView } from '@/features/database/database-view';
import { cn } from '@/lib/utils';
import { PageBody } from './page-body';
import { PageCover } from './page-cover';
import { isImageIcon } from './page-icon';
import { pageTitle } from './page-tree';

type Props = { page: PageDto; pages: PageDto[] };

/** Sahifaning yuqori paneldan pastdagi qismi: workspace ichida ham, havola orqali ham bir xil. */
export function PageMain({ page, pages }: Props) {
  if (page.kind === 'database' && !page.trashedAt)
    return <DatabaseView key={page.id} page={page} pages={pages} />;
  return (
    <div className="flex-1 overflow-y-auto">
      <PageCover key={`cover-${page.id}`} page={page} />
      <PageBody
        key={page.id}
        page={page}
        pages={pages}
        className={cn('px-6 sm:px-24', page.cover ? 'pt-9' : 'pt-20')}
      />
    </div>
  );
}

export const PageTabTitle = ({ page }: { page: PageDto }) => (
  <title>
    {[isImageIcon(page.icon) ? null : page.icon, pageTitle(page)].filter(Boolean).join(' ')}
  </title>
);
