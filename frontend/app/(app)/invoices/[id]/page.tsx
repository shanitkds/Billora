import type { Metadata } from "next";
import { Suspense } from "react";
import { InvoiceDetailView } from "@/src/features/invoices/components/InvoiceDetailView";
import { InvoiceLoading } from "@/src/features/invoices/components/InvoiceStateGuard";

export const metadata: Metadata = { title: "Invoice" };

async function InvoiceDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InvoiceDetailView id={id} />;
}

export default function InvoicePage({ params }: PageProps<"/invoices/[id]">) {
  return (
    <Suspense fallback={<InvoiceLoading />}>
      <InvoiceDetail params={params} />
    </Suspense>
  );
}
