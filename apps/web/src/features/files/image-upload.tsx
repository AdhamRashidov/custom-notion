'use client';

import { fileKind } from '@nova/shared';
import { toast } from 'sonner';
import { UploadButton } from './upload-button';
import { UploadStatus } from './upload-status';
import { startUpload, useUploads } from './uploads';

type Props = {
  /** Rasm qayerga tushishi */
  uploadKey: string;
  pageId: string;
  onUploaded: (fileId: string) => void;
};

/** Muqova va ikonka oynasidagi "Upload" bo'limi. */
export function ImageUpload({ uploadKey, pageId, onUploaded }: Props) {
  const upload = useUploads((uploads) => uploads[uploadKey]);
  const start = ([image]: File[]) =>
    startUpload(uploadKey, pageId, image!, ({ id, mime }) => {
      if (fileKind(mime) === 'image') onUploaded(id);
      else toast.error('This image format isn’t supported', { id: 'upload' });
    });
  return (
    <div className="p-3">
      {upload ? (
        <UploadStatus uploadKey={uploadKey} upload={upload} />
      ) : (
        <UploadButton accept="image/*" onFiles={start} />
      )}
    </div>
  );
}
