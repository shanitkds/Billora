'use client';

import { CheckCircle2, RotateCcw, Trash2 } from 'lucide-react';
import type { SyntheticEvent } from 'react';
import { getErrorMessage } from '../../../api/errors';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { useDisclosure } from '../../../hooks/useDisclosure';
import { cn } from '../../../lib/cn';
import { formatMoney } from '../../../lib/money';
import { useToast } from '../../../providers/ToastProvider';
import type { Invoice } from '../../../services/types';
import { useDeleteInvoice, useSetInvoiceStatus } from '../api';

/** Clicks and keys inside the actions must not also open the row (the row is clickable). */
const stop = (event: SyntheticEvent) => event.stopPropagation();

/**
 * Inline actions for one invoice in a list:
 *  - status toggle (Mark paid ⇄ Mark unpaid), applied at once with a toast
 *  - delete, after a confirm dialog
 */
export function InvoiceRowActions({ invoice, className }: { invoice: Invoice; className?: string }) {
  const setStatus = useSetInvoiceStatus();
  const deleteInvoice = useDeleteInvoice();
  const confirmDelete = useDisclosure();
  const toast = useToast();

  const isPaid = invoice.status === 'PAID';
  const nextStatus = isPaid ? 'UNPAID' : 'PAID';

  function toggleStatus() {
    setStatus.mutate(
      { id: invoice.id, status: nextStatus },
      {
        onSuccess: (updated) =>
          toast.success(
            `${updated.number} marked as ${updated.status === 'PAID' ? 'paid' : 'unpaid'}`,
            formatMoney(updated.total),
          ),
        onError: (error) => toast.error('Could not change the status', getErrorMessage(error)),
      },
    );
  }

  function remove() {
    deleteInvoice.mutate(invoice, {
      onSuccess: () => {
        toast.success(`${invoice.number} deleted`, invoice.customer.name);
        confirmDelete.close();
      },
      onError: (error) => {
        toast.error('Could not delete the invoice', getErrorMessage(error));
        confirmDelete.close();
      },
    });
  }

  return (
    <div className={cn('flex items-center justify-end gap-1', className)} onClick={stop} onKeyDown={stop}>
      <Button
        size="sm"
        variant={isPaid ? 'outline' : 'secondary'}
        onClick={toggleStatus}
        loading={setStatus.isPending}
        leftIcon={
          isPaid ? <RotateCcw className="size-3.5" aria-hidden /> : <CheckCircle2 className="size-3.5" aria-hidden />
        }
        aria-label={`Mark ${invoice.number} as ${isPaid ? 'unpaid' : 'paid'}`}
      >
        {isPaid ? 'Mark unpaid' : 'Mark paid'}
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="size-8 hover:bg-danger-soft hover:text-danger"
        onClick={confirmDelete.open}
        aria-label={`Delete ${invoice.number}`}
        title="Delete invoice"
      >
        <Trash2 className="size-4" aria-hidden />
      </Button>

      <ConfirmDialog
        open={confirmDelete.isOpen}
        onClose={confirmDelete.close}
        onConfirm={remove}
        loading={deleteInvoice.isPending}
        tone="danger"
        title={`Delete ${invoice.number}?`}
        description="The invoice and its notifications are removed for good. This can't be undone."
        confirmLabel="Delete invoice"
      >
        <div className="flex items-center justify-between rounded-xl bg-surface px-4 py-3 text-sm">
          <span className="text-muted">{invoice.customer.name}</span>
          <span className="font-display text-base font-bold tabular-nums">{formatMoney(invoice.total)}</span>
        </div>
      </ConfirmDialog>
    </div>
  );
}
