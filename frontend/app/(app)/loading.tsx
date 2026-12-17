import { Skeleton, StatCardsSkeleton } from "@/src/components/ui/Skeleton";

/** Generic page skeleton while a route segment loads. */
export default function Loading() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading page">
      <Skeleton className="h-9 w-56" />
      <StatCardsSkeleton />
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}
