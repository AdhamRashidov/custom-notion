'use client';

import { allows, type PageDto } from '@nova/shared';
import Link from 'next/link';
import { pageHref } from '@/lib/routes';
import { DeletePageDialog } from './delete-page-dialog';
import { useRestorePage } from './use-pages';

const action = 'rounded-md border border-current/60 px-2 py-0.5 disabled:opacity-50';

export function TrashBanner({ page }: { page: PageDto }) {
  const restore = useRestorePage();
  const { workspaceId, trashedRootId } = page;
  return (
    <div
      role="status"
      className="bg-destructive text-destructive-foreground flex flex-wrap items-center justify-center gap-3 px-4 py-2 text-sm"
    >
      {trashedRootId !== page.id ? (
        <>
          This page is in Trash with the page that contains it.
          {trashedRootId && (
            <Link href={pageHref({ workspaceId, id: trashedRootId })} className={action}>
              Open that page
            </Link>
          )}
        </>
      ) : (
        <>
          This page is in Trash.
          {allows(page.access, 'edit') && (
            <button
              className={action}
              disabled={restore.isPending}
              onClick={() => restore.mutate(page)}
            >
              Restore page
            </button>
          )}
          {allows(page.access, 'full') && (
            <DeletePageDialog page={page}>
              <button className={action}>Delete permanently</button>
            </DeletePageDialog>
          )}
        </>
      )}
    </div>
  );
}
