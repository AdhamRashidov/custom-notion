'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ErrorState } from '@/components/error-state';
import { OpenSidebarButton } from '@/features/sidebar/sidebar-toggle';
import { APP_NAME } from '@/lib/config';
import { pageHref } from '@/lib/routes';
import { PageMain, PageTabTitle } from './page-main';
import { PageSkeleton } from './page-skeleton';
import { PageTopbar } from './page-topbar';
import { GuestBanner } from '@/features/workspaces/guest-banner';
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
      <PageTabTitle page={page} />
      <PageTopbar page={page} pages={pages} />
      <GuestBanner workspaceId={workspaceId} />
      {page.trashedAt && <TrashBanner page={page} />}
      <PageMain page={page} pages={pages} />
    </>
  );
}
