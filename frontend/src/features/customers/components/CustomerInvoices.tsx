'use client';

import { FilePlus2, FileText } from 'lucide-react';
import { useState } from 'react';
import { LinkButton } from '../../../components/ui/Button';
import { Card, CardHeader, CardTitle } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Pagination } from '../../../components/ui/Pagination';
import { TableSkeleton } from '../../../components/ui/Skeleton';
import { cn } from '../../../lib/cn';
import { InvoiceStatusTabs, type StatusFilter } from '../../invoices/components/InvoiceStatusTabs';
import { InvoiceTable } from '../../invoices/components/InvoiceTable';
import { useCustomerInvoices, useCustomerSummary } from '../api';

const PAGE_SIZE = 5;

/** The customer's invoices with status tabs and pagination. */
export function CustomerInvoices({ customerId }: { customerId: string }) {
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [page, setPage] = useState(1);
  const { data, isPending, isPlaceholderData, error, refetch } = useCustomerInvoices(customerId, {
    status: status === 'ALL' ? undefined : status,
    page,
    limit: PAGE_SIZE,
  });
  // Tab counts come from the server summary, not from counting a page in the browser.
  const { data: summary } = useCustomerSummary(customerId);
  const counts = summary && { ALL: summary.invoiceCount, PAID: summary.paidCount, UNPAID: summary.unpaidCount };

  const newInvoiceHref = `/invoices/new?customerId=${customerId}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Invoices</CardTitle>
        <InvoiceStatusTabs
          value={status}
          counts={counts}
          onChange={(next) => {
            setStatus(next);
            setPage(1);
          }}
        />
      </CardHeader>

      {isPending ? (
        <TableSkeleton rows={PAGE_SIZE} columns={5} />
      ) : error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : data.items.length === 0 ? (
        status === 'ALL' ? (
          <EmptyState
            icon={FileText}
            title="No invoices for this customer yet"
            description="Create the first invoice for this customer."
            action={
              <LinkButton href={newInvoiceHref} leftIcon={<FilePlus2 className="size-4" aria-hidden />}>
                Create invoice
              </LinkButton>
            }
          />
        ) : (
          <EmptyState icon={FileText} title={`No ${status === 'PAID' ? 'paid' : 'unpaid'} invoices`} />
        )
      ) : (
        <>
          <div className={cn('transition-opacity', isPlaceholderData && 'opacity-60')} aria-busy={isPlaceholderData}>
            <InvoiceTable invoices={data.items} showCustomer={false} />
          </div>
          <Pagination meta={data.meta} onPageChange={setPage} itemLabel="invoices" />
        </>
      )}
    </Card>
  );
}
