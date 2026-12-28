'use client';

import type { PageDto } from '@nova/shared';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useUpdatePage } from './use-pages';

const SAVE_DELAY_MS = 500;
const TEXT =
  'col-start-1 row-start-1 text-[40px] leading-[1.2] font-bold break-words whitespace-pre-wrap';

/** Sidebar yozish bilan bir vaqtda yangilanadi, serverga esa to'xtagandan keyin saqlanadi. */
export function PageTitle({ page }: { page: PageDto }) {
  const { preview, save } = useUpdatePage(page);
  const [draft, setDraft] = useState<string | null>(null);
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const value = draft ?? page.title;

  const flush = () => {
    clearTimeout(timer.current);
    if (pending.current === null) return;
    save({ title: pending.current });
    pending.current = null;
  };
  const change = (title: string) => {
    setDraft(title);
    preview({ title });
    pending.current = title;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  };

  const flushNow = useEffectEvent(flush);
  useEffect(() => {
    const onHide = () => flushNow();
    window.addEventListener('pagehide', onHide);
    return () => window.removeEventListener('pagehide', onHide);
  }, []);

  return (
    <h1 className="grid">
      {/* Ko'rinmas nusxa textarea balandligini matnga moslab turadi */}
      <span aria-hidden className={`${TEXT} invisible`}>
        {value || 'New page'}{' '}
      </span>
      <textarea
        aria-label="Page title"
        rows={1}
        maxLength={500}
        autoFocus={!page.title}
        value={value}
        placeholder="New page"
        className={`${TEXT} placeholder:text-foreground/15 resize-none overflow-hidden bg-transparent outline-none`}
        onChange={(e) => change(e.target.value.replace(/\n/g, ' '))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        onBlur={() => {
          flush();
          setDraft(null);
        }}
      />
    </h1>
  );
}
