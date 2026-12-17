import type { Metadata } from "next";
import { Suspense } from "react";
import { InvoiceEditView } from "@/src/features/invoices/components/InvoiceEditView";
import { InvoiceLoading } from "@/src/features/invoices/components/InvoiceStateGuard";

export const metadata: Metadata = { title: "Edit invoice" };

async function InvoiceEdit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InvoiceEditView id={id} />;
}

export default function EditInvoicePage({ params }: PageProps<"/invoices/[id]/edit">) {
  return (
    <Suspense fallback={<InvoiceLoading />}>
      <InvoiceEdit params={params} />
    </Suspense>
  );
}
