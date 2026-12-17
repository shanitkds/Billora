import type { Metadata } from "next";
import { Suspense } from "react";
import { TableSkeleton } from "@/src/components/ui/Skeleton";
import { CustomersView } from "@/src/features/customers/components/CustomersView";

export const metadata: Metadata = { title: "Customers" };

export default function CustomersPage() {
  // useSearchParams (search + page in the URL) needs a Suspense boundary.
  return (
    <Suspense fallback={<TableSkeleton rows={6} columns={4} />}>
      <CustomersView />
    </Suspense>
  );
}
