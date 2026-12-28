import { WorkspaceHome } from '@/features/workspaces/workspace-home';

type Props = { params: Promise<{ workspaceId: string }> };

export default async function WorkspaceHomePage({ params }: Props) {
  return <WorkspaceHome {...await params} />;
}
