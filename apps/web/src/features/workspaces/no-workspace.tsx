'use client';

import { AuthShell, TextButton } from '@/features/auth/auth-shell';
import { useLogout } from '@/features/auth/use-auth';
import { WorkspaceForm } from './create-workspace-dialog';

/** Oxirgi workspace'idan chiqqan yoki chiqarilgan foydalanuvchi uchun. */
export function NoWorkspace() {
  const logout = useLogout();
  return (
    <AuthShell title="Create a workspace" subtitle="You’re not in any workspace yet">
      <WorkspaceForm />
      <TextButton onClick={() => logout.mutate('current')}>Log out</TextButton>
    </AuthShell>
  );
}
