import type { Metadata } from 'next';
import { SharedPage } from '@/features/sharing/shared-page';

type Props = { params: Promise<{ pageId: string }> };

/** Kirmagan odam `/w/…/p/…` havolasini ochganda proxy shu sahifani ko'rsatadi. */
export const metadata: Metadata = { title: null, robots: { index: false } };

export default async function PublicPage({ params }: Props) {
  return <SharedPage {...await params} isSignedIn={false} />;
}
