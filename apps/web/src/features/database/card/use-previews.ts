import { BULK_MAX, type PagePreviews } from '@nova/shared';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from '@/lib/api-client';
import { useDatabaseContext } from '../database-context';
import type { Row } from '../rows';

const PREVIEWS = 'previews';

/** Ko'rinib turgan kartalarning matni; "Page content" tanlanmagan bo'lsa so'ralmaydi. */
export function usePreviews(shown: Row[]): PagePreviews {
  const { page, view } = useDatabaseContext();
  const ids = shown.map((row) => row.page.id);
  const { data } = useQuery({
    queryKey: [PREVIEWS, page.id, ids],
    queryFn: async () => {
      const bulks = Array.from({ length: Math.ceil(ids.length / BULK_MAX) }, (_, i) =>
        ids.slice(i * BULK_MAX, (i + 1) * BULK_MAX),
      );
      const parts = await Promise.all(
        bulks.map((bulk) => api<PagePreviews>('POST', `/pages/${page.id}/previews`, { ids: bulk })),
      );
      return Object.assign({}, ...parts) as PagePreviews;
    },
    enabled: view.cardPreview === 'content' && ids.length > 0,
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
  return view.cardPreview === 'content' ? (data ?? {}) : {};
}

/** Yon oynada yozilgan matn u yopilgach kartada ko'rinadi. */
export function useFreshPreviews(openRowId: string | undefined): void {
  const client = useQueryClient();
  useEffect(() => {
    if (openRowId) return () => void client.invalidateQueries({ queryKey: [PREVIEWS] });
  }, [openRowId, client]);
}
