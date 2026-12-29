'use client';

import { coverOf, PAGE_COVERS, type PageDto } from '@nova/shared';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ImageUpload } from '@/features/files/image-upload';
import { LinkForm } from '@/features/files/link-form';

type Props = { page: PageDto; onChange: (cover: string | null) => void; children: ReactNode };

/** Muqovani galereyadan, kompyuterdan yoki havoladan tanlash. */
export function CoverPicker({ page, onChange, children }: Props) {
  const [open, setOpen] = useState(false);
  const pick = (cover: string | null) => {
    onChange(cover);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label="Page cover"
        className="w-[min(515px,calc(100vw-24px))] gap-0 p-0"
      >
        <Tabs defaultValue="gallery">
          <TabsList>
            <TabsTrigger value="gallery">Gallery</TabsTrigger>
            <TabsTrigger value="upload">Upload</TabsTrigger>
            <TabsTrigger value="link">Link</TabsTrigger>
            <Button variant="ghost" size="sm" className="ml-auto" onClick={() => pick(null)}>
              Remove
            </Button>
          </TabsList>
          <TabsContent value="gallery" className="p-3">
            <h3 className="text-muted-foreground mb-2 text-xs font-medium">Color & Gradient</h3>
            <div className="grid grid-cols-4 gap-1.5">
              {PAGE_COVERS.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-label={`${name.replace('-', ' to ')} cover`}
                  aria-pressed={page.cover === coverOf(name)}
                  className="focus-visible:ring-ring h-[61px] rounded-sm outline-none hover:opacity-85 focus-visible:ring-2"
                  style={{ background: `var(--cover-${name})` }}
                  onClick={() => pick(coverOf(name))}
                />
              ))}
            </div>
          </TabsContent>
          <TabsContent value="upload">
            <ImageUpload uploadKey={`cover:${page.id}`} pageId={page.id} onUploaded={pick} />
          </TabsContent>
          <TabsContent value="link">
            <LinkForm placeholder="Paste an image link…" submitLabel="Submit" onSubmit={pick} />
          </TabsContent>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}
