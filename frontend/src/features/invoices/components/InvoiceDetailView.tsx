'use client';

import { Pencil, Printer } from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { Button, LinkButton } from '../../../components/ui/Button';
import { useInvoice } from '../api';
import { InvoiceError, InvoiceLoading } from './InvoiceStateGuard';
import { InvoiceView } from './InvoiceView';
import { MarkPaidButton } from './MarkPaidButton';

export function InvoiceDetailView({ id }: { id: string }) {
  const { data: invoice, isPending, error, refetch } = useInvoice(id);

  if (isPending) return <InvoiceLoading />;
  if (error) return <InvoiceError error={error} onRetry={() => refetch()} />;

  const isPaid = invoice.status === 'PAID';

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={{ href: '/invoices', label: 'Invoices' }}
        title={invoice.number}
        description={`${invoice.customer.name}${invoice.customer.companyName ? ` · ${invoice.customer.companyName}` : ''}`}
        actions={
          <>
            <Button variant="outline" onClick={() => window.print()} leftIcon={<Printer className="size-4" aria-hidden />}>
              Print
            </Button>
            {!isPaid && (
              <>
                <LinkButton
                  href={`/invoices/${invoice.id}/edit`}
                  variant="outline"
                  leftIcon={<Pencil className="size-4" aria-hidden />}
                >
                  Edit
                </LinkButton>
                <MarkPaidButton invoice={invoice} />
              </>
            )}
          </>
        }
      />
      <InvoiceView invoice={invoice} />
    </div>
  );
}
