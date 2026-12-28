'use client';

import { EmojiPicker } from 'frimousse';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

type Props = { hasIcon: boolean; onChange: (icon: string | null) => void; children: ReactNode };

export function IconPicker({ hasIcon, onChange, children }: Props) {
  const [open, setOpen] = useState(false);
  const pick = (icon: string | null) => {
    onChange(icon);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="start" className="w-fit p-2">
        <EmojiPicker.Root
          onEmojiSelect={({ emoji }) => pick(emoji)}
          className="flex h-80 w-fit flex-col gap-2"
        >
          <div className="flex gap-1">
            <EmojiPicker.Search
              autoFocus
              aria-label="Filter emoji"
              placeholder="Filter…"
              className="bg-muted min-w-0 flex-1 rounded-md px-2 py-1.5 text-sm outline-none"
            />
            {hasIcon && (
              <Button variant="ghost" size="sm" onClick={() => pick(null)}>
                Remove
              </Button>
            )}
          </div>
          <EmojiPicker.Viewport className="relative flex-1 outline-none">
            <EmojiPicker.Loading className="text-muted-foreground absolute inset-0 grid place-items-center text-sm">
              Loading…
            </EmojiPicker.Loading>
            <EmojiPicker.Empty className="text-muted-foreground absolute inset-0 grid place-items-center text-sm">
              No results
            </EmojiPicker.Empty>
            <EmojiPicker.List
              className="pb-1 select-none"
              components={{
                CategoryHeader: ({ category, ...props }) => (
                  <div
                    className="bg-popover text-muted-foreground px-1 py-1.5 text-xs font-medium"
                    {...props}
                  >
                    {category.label}
                  </div>
                ),
                Emoji: ({ emoji, ...props }) => (
                  <button
                    className="data-[active]:bg-accent grid size-8 place-items-center rounded-md text-xl"
                    {...props}
                  >
                    {emoji.emoji}
                  </button>
                ),
              }}
            />
          </EmojiPicker.Viewport>
        </EmojiPicker.Root>
      </PopoverContent>
    </Popover>
  );
}
