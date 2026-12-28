'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { DatabaseView } from '@/features/database/database-view';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { OpenSidebarButton } from '@/features/sidebar/sidebar-toggle';
import { APP_NAME } from '@/lib/config';
import { pageHref } from '@/lib/routes';
import { PageBody } from './page-body';
import { PageTopbar } from './page-topbar';
import { pageTitle } from './page-tree';
import { TrashBanner } from './trash-banner';
import { usePage } from './use-pages';

export function PageView({ workspaceId, pageId }: { workspaceId: string; pageId: string }) {
  const router = useRouter();
  const { page, pages, error, refetch } = usePage(workspaceId, pageId);
  // Havolada boshqa workspace ko'rsatilgan: sahifa o'z manzilida ochiladi
  const correctHref = page && page.workspaceId !== workspaceId ? pageHref(page) : null;

  useEffect(() => {
    if (correctHref) router.replace(correctHref);
  }, [correctHref, router]);

  if (!page && error)
    return (
      <>
        <title>{APP_NAME}</title>
        <OpenSidebarButton className="m-2" />
        <ErrorState error={error} onRetry={refetch} />
      </>
    );
  if (!page || correctHref) return <PageSkeleton />;
  return (
    <>
      <title>{[page.icon, pageTitle(page)].filter(Boolean).join(' ')}</title>
      <PageTopbar page={page} pages={pages} />
      {page.trashedAt && <TrashBanner page={page} />}
      {page.kind === 'database' && !page.trashedAt ? (
        <DatabaseView key={page.id} page={page} pages={pages} />
      ) : (
        <div className="flex-1 overflow-y-auto">
          <PageBody key={page.id} page={page} pages={pages} className="px-6 pt-20 sm:px-24" />
        </div>
      )}
    </>
  );
}

export function PageSkeleton() {
  return (
    <div aria-busy className="mx-auto w-full max-w-4xl space-y-4 px-6 pt-32 sm:px-24">
      <Skeleton className="h-11 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
    </div>
  );
}
