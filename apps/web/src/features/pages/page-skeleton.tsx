import { Skeleton } from '@/components/ui/skeleton';

export function PageSkeleton() {
  return (
    <div aria-busy className="mx-auto w-full max-w-4xl space-y-4 px-6 pt-32 sm:px-24">
      <Skeleton className="h-11 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
    </div>
  );
}
