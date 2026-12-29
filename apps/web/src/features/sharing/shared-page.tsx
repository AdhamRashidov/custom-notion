'use client';

import type { PageDto } from '@nova/shared';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useMe } from '@/features/auth/use-auth';
import { useLiveUpdates } from '@/features/live/use-live-updates';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { Breadcrumb } from '@/features/pages/breadcrumb';
import { AccessLevelPill } from '@/features/pages/page-status';
import { PageMain, PageTabTitle } from '@/features/pages/page-main';
import { PageSkeleton } from '@/features/pages/page-skeleton';
import { api } from '@/lib/api-client';
import { pageHref, withNext } from '@/lib/routes';

type Props = { pageId: string; isSignedIn: boolean };

/** Havola orqali ochiq sahifa: workspace'da bo'lmagan yoki umuman kirmagan odam ko'radi. */
export function SharedPage({ pageId, isSignedIn }: Props) {
  const { data: me } = useMe(isSignedIn);
  useLiveUpdates({ userId: isSignedIn ? me?.id : null, workspaceId: null });
  const { data, error, refetch } = useQuery({
    queryKey: ['surroundings', pageId],
    queryFn: () => api<PageDto[]>('GET', `/pages/${pageId}/surroundings`),
  });
  const page = data?.find((p) => p.id === pageId);
  return (
    <main className="flex h-svh flex-col">
      <header className="flex h-11 shrink-0 items-center gap-1 px-3 text-sm">
        {page && <Breadcrumb page={page} pages={data!} />}
        {page && <AccessLevelPill page={page} />}
        <span className="flex-1" />
        <Button asChild variant="ghost">
          {isSignedIn ? (
            <Link href="/">My workspace</Link>
          ) : (
            <Link href={page ? withNext('/login', pageHref(page)) : '/login'}>Log in</Link>
          )}
        </Button>
      </header>
      {page && (
        <>
          <PageTabTitle page={page} />
          <PageMain page={page} pages={data!} />
        </>
      )}
      {!page && error && <ErrorState error={error} onRetry={() => void refetch()} />}
      {!page && !error && <PageSkeleton />}
    </main>
  );
}
