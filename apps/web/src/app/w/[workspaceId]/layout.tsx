import type { ReactNode } from 'react';
import { WorkspaceShell } from '@/features/workspaces/workspace-shell';

type Props = { children: ReactNode; params: Promise<{ workspaceId: string }> };

export default async function WorkspaceLayout({ children, params }: Props) {
  const { workspaceId } = await params;
  return <WorkspaceShell workspaceId={workspaceId}>{children}</WorkspaceShell>;
}
