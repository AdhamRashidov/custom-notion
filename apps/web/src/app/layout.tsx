import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { APP_NAME } from '@/lib/config';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: APP_NAME,
  description: 'Write, plan and organize in one workspace.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
