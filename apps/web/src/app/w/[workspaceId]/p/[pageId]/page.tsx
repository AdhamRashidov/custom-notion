import type { Metadata } from 'next';
import { PageView } from '@/features/pages/page-view';

type Props = { params: Promise<{ workspaceId: string; pageId: string }> };

/** Sarlavha sahifa nomi bilan birga o'zgaradi, uni PageView'ning o'zi chizadi. */
export const metadata: Metadata = { title: null };

export default async function WorkspacePage({ params }: Props) {
  return <PageView {...await params} />;
}
