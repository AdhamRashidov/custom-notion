'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { ErrorState } from '@/components/error-state';
import { useMe } from '@/features/auth/use-auth';
import { PageSkeleton } from '@/features/pages/page-skeleton';
import { NoWorkspace } from '@/features/workspaces/no-workspace';
import { useWorkspaces } from '@/features/workspaces/use-workspaces';
import { takeNext } from '@/lib/pending-next';
import { withNext, workspaceHref } from '@/lib/routes';
import { useUiStore } from '@/lib/ui-store';

/** Kirgandan keyingi yagona nuqta: onboarding yoki oxirgi ochilgan workspace'ga yo'naltiradi. */
export default function HomePage() {
  const router = useRouter();
  const me = useMe();
  const workspaces = useWorkspaces();
  const lastId = useUiStore((s) => s.lastWorkspaceId);
  const list = workspaces.data;
  const workspace = list?.find((w) => w.id === lastId) ?? list?.[0];
  const onboarded = me.data?.onboarded;
  const next = useRef<string | null>(null);

  useEffect(() => {
    if (onboarded === undefined || !list) return;
    next.current ??= takeNext();
    if (!onboarded) router.replace(withNext('/onboarding', next.current));
    else if (next.current !== '/') router.replace(next.current);
    else if (workspace) router.replace(workspaceHref(workspace.id));
  }, [onboarded, list, workspace, router]);

  const failed = [me, workspaces].find((q) => q.error);
  if (onboarded && list?.length === 0) return <NoWorkspace />;
  if (!failed?.error) return <PageSkeleton />;
  return <ErrorState error={failed.error} onRetry={() => void failed.refetch()} />;
}
