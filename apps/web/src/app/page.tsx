'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ErrorState } from '@/components/error-state';
import { useMe } from '@/features/auth/use-auth';
import { useWorkspaces } from '@/features/workspaces/use-workspaces';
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
    onboarded === false ? '/onboarding' : onboarded && workspace && `/w/${workspace.id}`;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  const failed = [me, workspaces].find((q) => q.error);
  if (!failed?.error) return null;
  return <ErrorState message={failed.error.message} onRetry={() => void failed.refetch()} />;
}
