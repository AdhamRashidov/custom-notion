import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api-client';

type Props = {
  error: Error;
  onRetry: () => void;
  /** Topilmaganda ko'rsatiladigan matn */
  missingMessage?: string;
};

/** Qayta urinish yordam bermaydigan xatolar: sahifa yo'q, begona yoki manzil noto'g'ri. */
const isMissing = (error: Error) =>
  error instanceof ApiError && ['NOT_FOUND', 'FORBIDDEN', 'VALIDATION'].includes(error.code);

export function ErrorState({
  error,
  onRetry,
  missingMessage = "This page doesn't exist or you don't have access",
}: Props) {
  const missing = isMissing(error);
  return (
    <div
      role="alert"
      className="flex h-full min-h-60 flex-col items-center justify-center gap-3 p-6 text-center"
    >
      <p className="text-muted-foreground text-sm">{missing ? missingMessage : error.message}</p>
      {missing ? (
        <Button asChild variant="outline">
          <Link href="/">Back to your workspace</Link>
        </Button>
      ) : (
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
