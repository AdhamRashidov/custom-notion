import type { PersonDto } from '@nova/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

/** Shu sahifaga biriktirsa bo'ladigan odamlar. Faqat to'ldira oladigan odam so'raydi. */
export const useAssignablePeople = (pageId: string) =>
  useQuery({
    queryKey: ['people', pageId],
    queryFn: () => api<PersonDto[]>('GET', `/pages/${pageId}/people`),
  });
