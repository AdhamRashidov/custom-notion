'use client';

import type { PageDto } from '@nova/shared';
import { DatabaseView } from '@/features/database/database-view';
import { PageBody } from './page-body';
import { pageTitle } from './page-tree';

type Props = { page: PageDto; pages: PageDto[] };

/** Sahifaning yuqori paneldan pastdagi qismi: workspace ichida ham, havola orqali ham bir xil. */
export function PageMain({ page, pages }: Props) {
  if (page.kind === 'database' && !page.trashedAt)
    return <DatabaseView key={page.id} page={page} pages={pages} />;
  return (
    <div className="flex-1 overflow-y-auto">
      <PageBody key={page.id} page={page} pages={pages} className="px-6 pt-20 sm:px-24" />
    </div>
  );
}

export const PageTabTitle = ({ page }: { page: PageDto }) => (
  <title>{[page.icon, pageTitle(page)].filter(Boolean).join(' ')}</title>
);
