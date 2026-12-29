import { Button } from '@/components/ui/button';
import { cancelUpload, retryUpload, type Upload } from './uploads';

/** Yuklash qayergacha borgani; uzilib qolsa davom ettirish tugmasi. */
export function UploadStatus({ uploadKey, upload }: { uploadKey: string; upload: Upload }) {
  const { name, percent, error } = upload;
  return (
    <span className="text-muted-foreground flex min-w-0 flex-1 items-center gap-2 text-sm">
      <span className="min-w-0 flex-1 truncate" title={error ?? undefined}>
        {name}
      </span>
      {error ? (
        <>
          <span role="alert" className="text-destructive shrink-0">
            Upload failed
          </span>
          <Button size="xs" variant="outline" onClick={() => retryUpload(uploadKey)}>
            Retry
          </Button>
        </>
      ) : (
        <span role="progressbar" aria-label={`Uploading ${name}`} aria-valuenow={percent}>
          {percent}%
        </span>
      )}
      <Button size="xs" variant="ghost" onClick={() => cancelUpload(uploadKey)}>
        Cancel
      </Button>
    </span>
  );
}
