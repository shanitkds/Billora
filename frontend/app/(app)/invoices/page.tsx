import type { Metadata } from "next";
import { Suspense } from "react";
import { TableSkeleton } from "@/src/components/ui/Skeleton";
import { InvoicesView } from "@/src/features/invoices/components/InvoicesView";

export const metadata: Metadata = { title: "Invoices" };

export default function InvoicesPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={8} columns={5} />}>
      <InvoicesView />
    </Suspense>
  );
}
