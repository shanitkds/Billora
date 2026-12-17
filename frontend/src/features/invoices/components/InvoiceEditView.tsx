'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { useToast } from '../../../providers/ToastProvider';
import { useInvoice } from '../api';
import { InvoiceForm } from './InvoiceForm';
import { InvoiceError, InvoiceLoading } from './InvoiceStateGuard';

export function InvoiceEditView({ id }: { id: string }) {
  const { data: invoice, isPending, error, refetch } = useInvoice(id);
  const router = useRouter();
  const toast = useToast();
  const isPaid = invoice?.status === 'PAID';

  // A paid invoice is locked: send the user back to the read-only view.
  useEffect(() => {
    if (!isPaid) return;
    toast.info('This invoice is paid', 'Paid invoices can no longer be edited.');
    router.replace(`/invoices/${id}`);
  }, [isPaid, id, router, toast]);

  if (isPending || isPaid) return <InvoiceLoading />;
  if (error) return <InvoiceError error={error} onRetry={() => refetch()} />;

  return (
    <>
      <PageHeader
        back={{ href: `/invoices/${invoice.id}`, label: invoice.number }}
        title={`Edit ${invoice.number}`}
        description="Only unpaid invoices can be edited. Totals are recalculated when you save."
      />
      <InvoiceForm invoice={invoice} />
    </>
  );
}
