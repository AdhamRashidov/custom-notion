'use client';

import type { PageDto } from '@nova/shared';
import dynamic from 'next/dynamic';
import type { ReactNode, Ref } from 'react';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useCreatePage } from '@/features/pages/use-pages';
import type { EditorHandle } from './block-editor';
import { usePageContent } from './use-page-content';

const EditorSkeleton = () => (
  <div aria-busy className="space-y-4 py-2">
    <Skeleton className="h-4 w-full" />
    <Skeleton className="h-4 w-5/6" />
  </div>
);

// Muharrir og'ir va faqat brauzerda ishlaydi: alohida bo'lak bo'lib yuklanadi
const BlockEditor = dynamic(() => import('./block-editor'), {
  ssr: false,
  loading: EditorSkeleton,
});

type Props = {
  page: PageDto;
  /** Muharrir bo'sh turganda ostida ko'rinadi */
  emptyState?: ReactNode;
  ref?: Ref<EditorHandle>;
};

export function PageEditor({ page, emptyState, ref }: Props) {
  const { data: session, error, dataUpdatedAt, refetch } = usePageContent(page.id);
  const create = useCreatePage(page.workspaceId);
  if (!session && error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!session) return <EditorSkeleton />;
  return (
    <BlockEditor
      // Kontent qayta yuklansa muharrir yangi bloklar bilan boshidan quriladi
      key={dataUpdatedAt}
      ref={ref}
      session={session}
      editable={!page.trashedAt}
      emptyState={emptyState}
      onCreatePage={(kind) => create.mutate({ parentId: page.id, kind })}
    />
  );
}
