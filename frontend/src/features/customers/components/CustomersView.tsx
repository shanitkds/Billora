'use client';

import { Plus, Users } from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Pagination } from '../../../components/ui/Pagination';
import { SearchInput } from '../../../components/ui/SearchInput';
import { TableSkeleton } from '../../../components/ui/Skeleton';
import { useDisclosure } from '../../../hooks/useDisclosure';
import { useQueryParams } from '../../../hooks/useQueryParams';
import { cn } from '../../../lib/cn';
import { useCustomers } from '../api';
import { CustomerFormModal } from './CustomerFormModal';
import { CustomerTable } from './CustomerTable';

const PAGE_SIZE = 10;

export function CustomersView() {
  const params = useQueryParams();
  const q = params.get('q') ?? '';
  const page = params.getPage();
  const createModal = useDisclosure();

  const { data, isPending, isPlaceholderData, error, refetch } = useCustomers({ q: q || undefined, page, limit: PAGE_SIZE });

  const addButton = (
    <Button onClick={createModal.open} leftIcon={<Plus className="size-4" aria-hidden />}>
      Add customer
    </Button>
  );

  return (
    <>
      <PageHeader title="Customers" description="People and businesses you bill." actions={addButton} />

      <Card>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            value={q}
            onChange={(value) => params.set({ q: value, page: 1 })}
            placeholder="Search name, email or company"
            label="Search customers"
          />
          {data && <p className="text-sm text-muted">{data.meta.total} customer{data.meta.total === 1 ? '' : 's'}</p>}
        </div>

        {isPending ? (
          <TableSkeleton rows={6} columns={4} />
        ) : error ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : data.items.length === 0 ? (
          q ? (
            <EmptyState icon={Users} title="No matching customers" description={`Nothing matches “${q}”. Try another search.`} />
          ) : (
            <EmptyState
              icon={Users}
              title="No customers yet"
              description="Add your first customer to start creating invoices."
              action={addButton}
            />
          )
        ) : (
          <div className={cn('transition-opacity', isPlaceholderData && 'opacity-60')}>
            <CustomerTable customers={data.items} />
            <Pagination meta={data.meta} onPageChange={(next) => params.set({ page: next })} itemLabel="customers" />
          </div>
        )}
      </Card>

      <CustomerFormModal open={createModal.isOpen} onClose={createModal.close} />
    </>
  );
}
