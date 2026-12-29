'use client';

import { PAGE_TITLE_MAX, type PageDto } from '@nova/shared';
import { useLayoutEffect, useRef } from 'react';
import { pageTitle, untitled } from './page-tree';
import { useUpdatePage } from './use-pages';

const SAVE_DELAY_MS = 500;
const TEXT =
  'col-start-1 row-start-1 text-[40px] leading-[1.2] font-bold break-words whitespace-pre-wrap';

/** Yangi qator o'rniga bo'shliq qo'yadi; DOM'ning o'zi o'zgartirilgani uchun kursor joyida qoladi. */
function toSingleLine(input: HTMLTextAreaElement): string {
  if (input.value.includes('\n')) {
    const caret = input.selectionStart;
    input.value = input.value.replaceAll('\n', ' ');
    input.setSelectionRange(caret, caret);
  }
  return input.value;
}

/** Sidebar yozish bilan bir vaqtda yangilanadi, serverga esa to'xtagandan keyin saqlanadi. */
export function PageTitle({ page, onEnter }: { page: PageDto; onEnter?: () => void }) {
  const { edit, save } = useUpdatePage(page);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const input = useRef<HTMLTextAreaElement>(null);
  const caret = useRef(0);

  // Sarlavhani boshqa odam o'zgartirsa brauzer kursorni oxiriga sakratadi: joyiga qaytariladi
  useLayoutEffect(() => {
    const element = input.current!;
    if (document.activeElement !== element) return;
    if (element.selectionStart !== caret.current) {
      element.setSelectionRange(caret.current, caret.current);
    }
  }, [page.title]);

  const flush = () => {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    save();
  };
  const change = (title: string) => {
    edit({ title });
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  };

  return (
    <h1 className="grid grid-cols-1">
      {/* Ko'rinmas nusxa textarea balandligini matnga moslab turadi */}
      <span aria-hidden className={`${TEXT} invisible`}>
        {pageTitle(page)}{' '}
      </span>
      <textarea
        ref={input}
        aria-label="Page title"
        rows={1}
        maxLength={PAGE_TITLE_MAX}
        autoFocus={!page.title}
        value={page.title}
        placeholder={untitled(page)}
        className={`${TEXT} placeholder:text-foreground/15 resize-none overflow-hidden bg-transparent outline-none`}
        onChange={(e) => {
          const title = toSingleLine(e.currentTarget);
          caret.current = e.currentTarget.selectionStart;
          change(title);
        }}
        onSelect={(e) => (caret.current = e.currentTarget.selectionStart)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onEnter?.();
          }
        }}
        onBlur={flush}
      />
    </h1>
  );
}
