'use client';

import {
  focusManager,
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { ThemeProvider } from 'next-themes';
import { type ReactNode, useState } from 'react';
import { toast } from 'sonner';
import { OfflineBanner } from '@/components/offline-banner';
import { Toaster } from '@/components/ui/sonner';
import { ApiError, isForbidden } from '@/lib/api-client';
import { ACCESS_KEYS } from '@/lib/access-keys';
import { reloadAt } from '@/lib/reload-at';
import { withNext } from '@/lib/routes';

/** Sukutda faqat tab almashishi seziladi; yonma-yon turgan oynaga bosib o'tish ham hisobga olinadi. */
focusManager.setEventListener((onFocus) => {
  if (typeof window === 'undefined') return;
  const refresh = () => onFocus();
  window.addEventListener('visibilitychange', refresh);
  window.addEventListener('focus', refresh);
  return () => {
    window.removeEventListener('visibilitychange', refresh);
    window.removeEventListener('focus', refresh);
  };
});

/** Sessiya tugagan bo'lsa login sahifasiga o'tkazadi; kirgach shu sahifaga qaytiladi. */
function handleExpired(error: Error): boolean {
  if (!(error instanceof ApiError) || error.code !== 'UNAUTHENTICATED') return false;
  const { pathname, search } = window.location;
  reloadAt(withNext('/login', pathname + search));
  return true;
}

function createClient() {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: (error) => void handleExpired(error) }),
    mutationCache: new MutationCache({
      onError: (error, _vars, _ctx, mutation) => {
        if (handleExpired(error)) return;
        if (!mutation.meta?.inlineError) toast.error(error.message);
        // Huquq boshqa joyda o'zgargan, ekrandagisi eskirgan
        if (isForbidden(error)) {
          for (const queryKey of ACCESS_KEYS) void client.invalidateQueries({ queryKey });
        }
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Faqat tarmoq/server xatosi qayta uriniladi; 401/404 ni takrorlash foydasiz
        retry: (count, error) =>
          error instanceof ApiError && error.code === 'INTERNAL' && count < 2,
      },
    },
  });
  return client;
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(createClient);
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        {children}
        <OfflineBanner />
        <Toaster position="bottom-center" />
      </ThemeProvider>
      <ReactQueryDevtools buttonPosition="bottom-right" />
    </QueryClientProvider>
  );
}
