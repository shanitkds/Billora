import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { CustomerDetailView } from "@/src/features/customers/components/CustomerDetailView";

export const metadata: Metadata = { title: "Customer" };

async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CustomerDetailView id={id} />;
}

export default function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <CustomerDetail params={params} />
    </Suspense>
  );
}
