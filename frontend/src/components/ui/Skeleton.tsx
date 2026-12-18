import { cn } from '../../lib/cn';

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-md bg-surface-strong', className)} />;
}

/** Placeholder rows shaped like a table. */
export function TableSkeleton({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-border">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex items-center gap-4 px-5 py-4">
          {Array.from({ length: columns }, (_, col) => (
            <Skeleton key={col} className={cn('h-4', col === 0 ? 'w-1/4' : 'flex-1')} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function StatCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5 [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="rounded-2xl border border-border p-4 sm:p-5">
          <Skeleton className="size-10 rounded-xl" />
          <Skeleton className="mt-4 h-3 w-20" />
          <Skeleton className="mt-2 h-7 w-full max-w-32" />
        </div>
      ))}
    </div>
  );
}
