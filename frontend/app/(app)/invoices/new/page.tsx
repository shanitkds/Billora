import type { Metadata } from "next";
import { Suspense } from "react";
import { InvoiceLoading } from "@/src/features/invoices/components/InvoiceStateGuard";
import { NewInvoiceView } from "@/src/features/invoices/components/NewInvoiceView";

export const metadata: Metadata = { title: "New invoice" };

export default function NewInvoicePage() {
  return (
    <Suspense fallback={<InvoiceLoading />}>
      <NewInvoiceView />
    </Suspense>
  );
}
