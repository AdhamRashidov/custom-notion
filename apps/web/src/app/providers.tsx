'use client';

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { ThemeProvider } from 'next-themes';
import { type ReactNode, useState } from 'react';
import { toast } from 'sonner';
import { OfflineBanner } from '@/components/offline-banner';
import { Toaster } from '@/components/ui/sonner';
import { ApiError } from '@/lib/api-client';
import { withNext } from '@/lib/routes';

/** Sessiya tugagan bo'lsa login sahifasiga o'tkazadi; kirgach shu sahifaga qaytiladi. */
function handleExpired(error: Error): boolean {
  if (!(error instanceof ApiError) || error.code !== 'UNAUTHENTICATED') return false;
  const { pathname, search } = window.location;
  // To'liq qayta yuklash ataylab: xotiradagi barcha foydalanuvchi ma'lumoti tozalanadi
  window.location.assign(withNext('/login', pathname + search));
  return true;
}

function createClient() {
  return new QueryClient({
    queryCache: new QueryCache({ onError: (error) => void handleExpired(error) }),
    mutationCache: new MutationCache({
      onError: (error, _vars, _ctx, mutation) => {
        if (!handleExpired(error) && !mutation.meta?.inlineError) toast.error(error.message);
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
