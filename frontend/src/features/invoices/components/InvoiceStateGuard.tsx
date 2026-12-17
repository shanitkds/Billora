'use client';

import { FileX } from 'lucide-react';
import { ApiError } from '../../../api/errors';
import { LinkButton } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Skeleton } from '../../../components/ui/Skeleton';

/** Shared loading / not found / error screens for the invoice detail and edit pages. */
export function InvoiceLoading() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading invoice">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-[480px] rounded-2xl" />
    </div>
  );
}

export function InvoiceError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (error instanceof ApiError && error.status === 404) {
    return (
      <Card>
        <EmptyState
          icon={FileX}
          title="Invoice not found"
          description="It may not exist, or it belongs to another account."
          action={<LinkButton href="/invoices">Back to invoices</LinkButton>}
        />
      </Card>
    );
  }
  return (
    <Card>
      <ErrorState error={error} onRetry={onRetry} />
    </Card>
  );
}
