'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { AuthShell, AuthSkeleton } from '@/features/auth/auth-shell';
import { useMe } from '@/features/auth/use-auth';
import { inviteHref, withNext, workspaceHref } from '@/lib/routes';
import { countMembers } from './count-members';
import { useInvitePreview, useJoinWorkspace } from './use-members';

/** Taklif havolasi ochilganda. Profilini to'ldirmagan odam avval onboarding'dan o'tadi. */
export function JoinWorkspace({ token }: { token: string }) {
  const router = useRouter();
  const me = useMe();
  const invite = useInvitePreview(token);
  const workspace = invite.data;
  const join = useJoinWorkspace(token);
  const needsProfile = me.data?.onboarded === false;
  useEffect(() => {
    if (needsProfile) router.replace(withNext('/onboarding', inviteHref(token)));
  }, [needsProfile, router, token]);

  const failed = [me, invite].find((query) => query.error);
  if (failed?.error) {
    return (
      <ErrorState
        error={failed.error}
        onRetry={() => void failed.refetch()}
        missingMessage="This invite link is no longer valid. Ask for a new one"
      />
    );
  }
  if (!workspace || !me.data || needsProfile) return <AuthSkeleton />;
  return (
    <AuthShell title={`Join ${workspace.name}`} subtitle={countMembers(workspace.memberCount)}>
      <Button
        className="h-10 w-full rounded-[8px] text-sm"
        disabled={join.isPending || join.isSuccess}
        onClick={() =>
          join.mutate(undefined, { onSuccess: ({ id }) => router.replace(workspaceHref(id)) })
        }
      >
        Join workspace
      </Button>
      <p className="text-muted-foreground text-center text-sm">You’ll join as {me.data.email}</p>
    </AuthShell>
  );
}
