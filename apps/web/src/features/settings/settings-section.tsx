import type { ReactNode } from 'react';

export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-3 border-b py-5 text-sm first:pt-0 last:border-b-0 last:pb-0">
      <h3 className="font-medium">{title}</h3>
      {children}
    </section>
  );
}
