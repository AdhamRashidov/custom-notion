'use client';

import { type ComponentProps, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { acceptable } from './uploads';

type Props = {
  accept?: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
} & Omit<ComponentProps<typeof Button>, 'onClick'>;

/** Kompyuterdan fayl tanlaydigan tugma. */
export function UploadButton({
  accept,
  multiple = false,
  onFiles,
  children = 'Upload file',
  ...props
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        {...props}
        onClick={() => input.current?.click()}
      >
        {children}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        aria-label="File to upload"
        accept={accept}
        multiple={multiple}
        onChange={({ currentTarget }) => {
          const files = acceptable([...(currentTarget.files ?? [])]);
          currentTarget.value = ''; // o'sha faylni yana tanlash ham ishlasin
          if (files.length > 0) onFiles(files);
        }}
      />
    </>
  );
}
