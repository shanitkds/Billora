'use client';

import { FilePlus2, FileText } from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { LinkButton } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Pagination } from '../../../components/ui/Pagination';
import { SearchInput } from '../../../components/ui/SearchInput';
import { TableSkeleton } from '../../../components/ui/Skeleton';
import { useQueryParams } from '../../../hooks/useQueryParams';
import { cn } from '../../../lib/cn';
import { useInvoices } from '../api';
import { InvoiceStatusTabs, parseStatusFilter } from './InvoiceStatusTabs';
import { InvoiceTable } from './InvoiceTable';

const PAGE_SIZE = 10;

export function InvoicesView() {
  const params = useQueryParams();
  const status = parseStatusFilter(params.get('status'));
  const q = params.get('q') ?? '';
  const page = params.getPage();

  const { data, isPending, isPlaceholderData, error, refetch } = useInvoices({
    status: status === 'ALL' ? undefined : status,
    q: q || undefined,
    page,
    limit: PAGE_SIZE,
  });

  const newInvoice = (
    <LinkButton href="/invoices/new" leftIcon={<FilePlus2 className="size-4" aria-hidden />}>
      New invoice
    </LinkButton>
  );
  const filtered = status !== 'ALL' || q;

  return (
    <>
      <PageHeader title="Invoices" description="Create, track and collect payments." actions={newInvoice} />

      <Card>
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center md:justify-between">
          <InvoiceStatusTabs value={status} onChange={(next) => params.set({ status: next === 'ALL' ? undefined : next, page: 1 })} />
          <SearchInput
            value={q}
            onChange={(value) => params.set({ q: value, page: 1 })}
            placeholder="Search number or customer"
            label="Search invoices"
          />
        </div>

        {isPending ? (
          <TableSkeleton rows={8} columns={5} />
        ) : error ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : data.items.length === 0 ? (
          filtered ? (
            <EmptyState icon={FileText} title="No invoices found" description="Try a different status or search." />
          ) : (
            <EmptyState
              icon={FileText}
              title="No invoices yet"
              description="Create your first invoice to start getting paid."
              action={newInvoice}
            />
          )
        ) : (
          <div className={cn('transition-opacity', isPlaceholderData && 'opacity-60')} aria-busy={isPlaceholderData}>
            <InvoiceTable invoices={data.items} />
            <Pagination meta={data.meta} onPageChange={(next) => params.set({ page: next })} itemLabel="invoices" />
          </div>
        )}
      </Card>
    </>
  );
}
