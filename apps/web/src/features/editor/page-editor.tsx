'use client';

import type { PageDto } from '@nova/shared';
import { useQueryClient } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { type ReactNode, type Ref, useEffect } from 'react';
import { toast } from 'sonner';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { roomOf, usePageRoom } from '@/features/live/use-page-room';
import { setCachedUpdatedAt, useCreatePage } from '@/features/pages/use-pages';
import type { EditorHandle } from './block-editor';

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
  const { status, doc, mode, savedAt, isTooLarge } = usePageRoom(page.id);
  const create = useCreatePage(page.workspaceId);
  const client = useQueryClient();

  useEffect(() => {
    if (savedAt) setCachedUpdatedAt(client, page, savedAt);
    // Faqat yangi yozuvda: sahifaning boshqa o'zgarishlari vaqtni orqaga qaytarmasin
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedAt]);
  useEffect(() => {
    const id = `too-large-${page.id}`;
    if (isTooLarge) {
      toast.error('This page is too large to save. Undo or delete some content.', {
        id,
        duration: Infinity,
      });
    }
    return () => void toast.dismiss(id);
  }, [isTooLarge, page.id]);

  if (status === 'gone') {
    return (
      <ErrorState
        error={new Error('This page is no longer available')}
        onRetry={roomOf(page.id).retry}
      />
    );
  }
  if (status === 'opening') return <EditorSkeleton />;
  return (
    <BlockEditor
      key={doc.guid}
      ref={ref}
      pageId={page.id}
      doc={doc}
      editable={mode === 'edit' && !page.trashedAt}
      emptyState={emptyState}
      onCreatePage={(kind) => create.mutate({ parentId: page.id, kind })}
    />
  );
}
