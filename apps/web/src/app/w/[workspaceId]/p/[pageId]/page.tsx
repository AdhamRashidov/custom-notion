import { PageView } from '@/features/pages/page-view';

type Props = { params: Promise<{ workspaceId: string; pageId: string }> };

export default async function WorkspacePage({ params }: Props) {
  return <PageView {...await params} />;
}
