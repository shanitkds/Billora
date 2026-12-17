'use client';

import { FilePlus2, Mail, MapPin, Pencil, Phone, ReceiptText, StickyNote, UserX } from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { Avatar } from '../../../components/ui/Avatar';
import { Button, LinkButton } from '../../../components/ui/Button';
import { Card, CardContent } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Skeleton } from '../../../components/ui/Skeleton';
import { ApiError } from '../../../api/errors';
import { useDisclosure } from '../../../hooks/useDisclosure';
import { formatDate } from '../../../lib/format';
import { useCustomer } from '../api';
import { CustomerFormModal } from './CustomerFormModal';
import { CustomerInvoices } from './CustomerInvoices';
import { CustomerSummaryCards } from './CustomerSummaryCards';
import { DeleteCustomerButton } from './DeleteCustomerButton';

export function CustomerDetailView({ id }: { id: string }) {
  const { data: customer, isPending, error, refetch } = useCustomer(id);
  const editModal = useDisclosure();

  if (isPending) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading customer">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (error) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <Card>
          <EmptyState
            icon={UserX}
            title="Customer not found"
            description="It may have been removed, or the link is wrong."
            action={<LinkButton href="/customers">Back to customers</LinkButton>}
          />
        </Card>
      );
    }
    return (
      <Card>
        <ErrorState error={error} onRetry={() => refetch()} />
      </Card>
    );
  }

  const address = customer.address;
  const addressText = address
    ? [address.line1, address.line2, address.city, address.state, address.postalCode, address.country].filter(Boolean).join(', ')
    : '';

  return (
    <>
      <PageHeader
        back={{ href: '/customers', label: 'Customers' }}
        title={customer.name}
        description={customer.companyName ?? `Customer since ${formatDate(customer.createdAt)}`}
        actions={
          <>
            <Button variant="outline" onClick={editModal.open} leftIcon={<Pencil className="size-4" aria-hidden />}>
              Edit
            </Button>
            <DeleteCustomerButton customer={customer} />
            <LinkButton href={`/invoices/new?customerId=${customer.id}`} leftIcon={<FilePlus2 className="size-4" aria-hidden />}>
              New invoice
            </LinkButton>
          </>
        }
      />

      <CustomerSummaryCards customerId={customer.id} />

      <div className="mt-6 grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="self-start">
          <CardContent className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <Avatar name={customer.name} className="size-12 text-sm" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{customer.name}</p>
                {customer.companyName && <p className="truncate text-sm text-muted">{customer.companyName}</p>}
              </div>
            </div>
            <dl className="flex flex-col gap-3 text-sm">
              <InfoRow icon={Mail} label="Email">
                <a href={`mailto:${customer.email}`} className="focus-ring rounded text-primary hover:underline">
                  {customer.email}
                </a>
              </InfoRow>
              <InfoRow icon={Phone} label="Phone">{customer.phone ?? '—'}</InfoRow>
              {customer.gstin && <InfoRow icon={ReceiptText} label="GSTIN">{customer.gstin}</InfoRow>}
              {addressText && <InfoRow icon={MapPin} label="Address">{addressText}</InfoRow>}
              {customer.notes && <InfoRow icon={StickyNote} label="Notes">{customer.notes}</InfoRow>}
            </dl>
          </CardContent>
        </Card>

        <div className="min-w-0">
          <CustomerInvoices customerId={customer.id} />
        </div>
      </div>

      <CustomerFormModal open={editModal.isOpen} onClose={editModal.close} customer={customer} />
    </>
  );
}

function InfoRow({ icon: Icon, label, children }: { icon: typeof Mail; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="break-words">{children}</dd>
      </div>
    </div>
  );
}
