import type { ContentBlock } from '@nova/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useMe } from '@/features/auth/use-auth';
import { isForbidden } from '@/lib/api-client';
import {
  adoptServerVersion,
  backupSessions,
  type ContentSession,
  editSession,
  fetchContent,
  isConflict,
  openSession,
  reopenSession,
  saveSession,
  sendSessions,
} from './content-session';

const SAVE_INTERVAL_MS = 1000;

const contentKey = (pageId: string) => ['content', pageId];

/** Tahrirlamaydigan odam uchun: sessiyasiz, boshqalarning o'zgarishi oynaga qaytganda olinadi. */
export function usePageContent(pageId: string) {
  return useQuery({
    queryKey: ['content-view', pageId],
    queryFn: () => fetchContent(pageId),
  });
}

/** Sahifaning kontent sessiyasi. Ochilgach haqiqat manbai muharrirning o'zi, shuning uchun qayta olinmaydi. */
export function useContentSession(pageId: string) {
  const { data: me } = useMe();
  return useQuery({
    queryKey: contentKey(pageId),
    queryFn: () => openSession(pageId, me!.id),
    enabled: Boolean(me),
    staleTime: Infinity,
    gcTime: 0,
    structuralSharing: false, // sessiya o'zgaruvchan obyekt, nusxasi olinmaydi
  });
}

/** Yozish davom etsa ham har soniyada bir marta saqlaydi. `read` muharrirdagi hozirgi bloklarni beradi. */
export function useAutosave(session: ContentSession, read: () => ContentBlock[]) {
  const client = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toastId = `content-${session.pageId}`;

  const { mutate } = useMutation({
    meta: { inlineError: true },
    scope: { id: toastId },
    mutationFn: () => saveSession(session),
    onSuccess: () => toast.dismiss(toastId),
    onError: (error) => showError(error),
  });

  const showError = (error: Error) => {
    if (isForbidden(error)) return void toast.error(error.message, { id: toastId });
    const conflict = isConflict(error);
    toast.error(error.message, {
      id: toastId,
      duration: Infinity,
      action: conflict
        ? { label: 'Load latest', onClick: () => void loadLatest(error) }
        : { label: 'Retry', onClick: () => mutate() },
      cancel: conflict ? { label: 'Keep mine', onClick: () => void keepMine() } : undefined,
    });
  };
  const loadLatest = async (conflict: Error) => {
    try {
      client.setQueryData(contentKey(session.pageId), await reopenSession(session));
    } catch {
      showError(conflict); // hech narsa yo'qolmadi, tanlov qayta taklif qilinadi
    }
  };
  const keepMine = async () => {
    try {
      await adoptServerVersion(session);
    } finally {
      mutate();
    }
  };

  /** Kutilayotgan tahrirni muharrirdan sessiyaga ko'chiradi. */
  const capture = () => {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    editSession(session, read());
  };
  const flush = () => {
    capture();
    if (session.dirty) mutate();
  };

  const schedule = () => {
    timer.current ??= setTimeout(flush, SAVE_INTERVAL_MS);
  };
  /** Yopish bekor qilinsa yoki sahifa brauzer xotirasidan qaytsa, saqlash davom etadi. */
  const captureOnExit = () => {
    capture();
    if (session.dirty) schedule();
  };

  const latest = useRef({ captureOnExit, flush });
  useEffect(() => {
    latest.current = { captureOnExit, flush };
  });
  useEffect(() => {
    latest.current.flush(); // zaxiradan yoki xotiradan tiklangan tahrir
    const captureEdit = () => latest.current.captureOnExit();
    // `capture` bosqichi: tahrir umumiy `useSaveContentOnExit` dan oldin sessiyaga tushadi
    window.addEventListener('beforeunload', captureEdit, { capture: true });
    window.addEventListener('pagehide', captureEdit, { capture: true });
    return () => {
      window.removeEventListener('beforeunload', captureEdit, { capture: true });
      window.removeEventListener('pagehide', captureEdit, { capture: true });
      latest.current.flush();
    };
  }, []);

  return schedule;
}

/** Barcha sahifalarning saqlanmagan kontenti: brauzerga nusxalanadi va serverga oxirgi marta yuboriladi. */
export function useSaveContentOnExit() {
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!backupSessions()) event.preventDefault();
    };
    const save = () => {
      backupSessions();
      sendSessions();
    };
    window.addEventListener('beforeunload', warn);
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('pagehide', save);
    };
  }, []);
}
