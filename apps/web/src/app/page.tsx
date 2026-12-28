'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ErrorState } from '@/components/error-state';
import { useMe } from '@/features/auth/use-auth';
import { PageSkeleton } from '@/features/pages/page-view';
import { useWorkspaces } from '@/features/workspaces/use-workspaces';
import { workspaceHref } from '@/lib/routes';
import { useUiStore } from '@/lib/ui-store';

/** Kirgandan keyingi yagona nuqta: onboarding yoki oxirgi ochilgan workspace'ga yo'naltiradi. */
export default function HomePage() {
  const router = useRouter();
  const me = useMe();
  const workspaces = useWorkspaces();
  const lastId = useUiStore((s) => s.lastWorkspaceId);
  const workspace = workspaces.data?.find((w) => w.id === lastId) ?? workspaces.data?.[0];
  const onboarded = me.data?.onboarded;
  const target =
    onboarded === false ? '/onboarding' : onboarded && workspace && workspaceHref(workspace.id);

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  const failed = [me, workspaces].find((q) => q.error);
  if (!failed?.error) return <PageSkeleton />;
  return <ErrorState error={failed.error} onRetry={() => void failed.refetch()} />;
}
