'use client';

import { useSearchParams } from 'next/navigation';
import { PageHeader } from '../../../components/layout/PageHeader';
import { InvoiceForm } from './InvoiceForm';

export function NewInvoiceView() {
  const customerId = useSearchParams().get('customerId') ?? undefined;

  return (
    <>
      <PageHeader
        back={{ href: '/invoices', label: 'Invoices' }}
        title="New invoice"
        description="Pick a customer, add line items, and the totals update as you type."
      />
      {/* Keyed so a different ?customerId= starts a fresh form (the page stays alive between visits). */}
      <InvoiceForm key={customerId ?? 'none'} defaultCustomerId={customerId} />
    </>
  );
}
