'use client';

import type { PageDto } from '@nova/shared';
import { useQuery } from '@tanstack/react-query';
import { defaultEmojiDataResolver, EmojiPicker } from 'frimousse';
import { type ReactNode, useState } from 'react';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ImageUpload } from '@/features/files/image-upload';

const LOAD_TIMEOUT_MS = 10_000;
const NOTE = 'text-muted-foreground absolute inset-0 grid place-items-center text-sm';

/** Emoji ro'yxati CDN'dan keladi; frimousse o'zi xatoni bildirmaydi, shuning uchun alohida olinadi. */
function useEmojiData() {
  return useQuery({
    queryKey: ['emoji-data'],
    queryFn: async () => {
      try {
        return await defaultEmojiDataResolver('en', {
          signal: AbortSignal.timeout(LOAD_TIMEOUT_MS),
        });
      } catch (cause) {
        throw new Error("Couldn't load emoji. Check your connection and try again.", { cause });
      }
    },
    staleTime: Infinity,
  });
}

type Props = { page: PageDto; onChange: (icon: string | null) => void; children: ReactNode };

export function IconPicker({ page, onChange, children }: Props) {
  const [open, setOpen] = useState(false);
  const pick = (icon: string | null) => {
    onChange(icon);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="start" className="h-84 w-80 gap-0 p-0">
        <Tabs defaultValue="emoji">
          <TabsList>
            <TabsTrigger value="emoji">Emoji</TabsTrigger>
            <TabsTrigger value="upload">Upload</TabsTrigger>
            {page.icon !== null && (
              <Button variant="ghost" size="sm" className="ml-auto" onClick={() => pick(null)}>
                Remove
              </Button>
            )}
          </TabsList>
          <TabsContent value="emoji" className="p-2">
            <EmojiList onPick={pick} />
          </TabsContent>
          <TabsContent value="upload">
            <ImageUpload uploadKey={`icon:${page.id}`} pageId={page.id} onUploaded={pick} />
          </TabsContent>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}

export function EmojiList({ onPick }: { onPick: (emoji: string) => void }) {
  const { data, error, refetch } = useEmojiData();
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <p className="text-muted-foreground m-auto text-sm">Loading…</p>;
  return (
    <EmojiPicker.Root
      resolveEmojiData={() => data}
      onEmojiSelect={({ emoji }) => onPick(emoji)}
      className="flex min-h-0 flex-1 flex-col gap-2"
    >
      <EmojiPicker.Search
        autoFocus
        aria-label="Filter emoji"
        placeholder="Filter…"
        className="bg-muted rounded-md px-2 py-1.5 text-sm outline-none"
      />
      <EmojiPicker.Viewport className="relative flex-1 outline-none">
        <EmojiPicker.Empty className={NOTE}>No results</EmojiPicker.Empty>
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
  );
}
