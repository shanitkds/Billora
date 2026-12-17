'use client';

import { CheckCircle2 } from 'lucide-react';
import { getErrorMessage } from '../../../api/errors';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { useDisclosure } from '../../../hooks/useDisclosure';
import { formatMoney } from '../../../lib/money';
import { useToast } from '../../../providers/ToastProvider';
import type { Invoice } from '../../../services/types';
import { useMarkPaid } from '../api';

/** "Mark as paid" always asks first: it locks the invoice for editing (it can be marked unpaid again from the list). */
export function MarkPaidButton({ invoice }: { invoice: Invoice }) {
  const dialog = useDisclosure();
  const markPaid = useMarkPaid(invoice.id);
  const toast = useToast();

  function confirm() {
    markPaid.mutate(undefined, {
      onSuccess: (paid) => {
        toast.success(`${paid.number} marked as paid`, formatMoney(paid.total));
        dialog.close();
      },
      onError: (error) => {
        toast.error('Could not mark as paid', getErrorMessage(error));
        dialog.close();
      },
    });
  }

  return (
    <>
      <Button onClick={dialog.open} leftIcon={<CheckCircle2 className="size-4" aria-hidden />}>
        Mark as paid
      </Button>
      <ConfirmDialog
        open={dialog.isOpen}
        onClose={dialog.close}
        onConfirm={confirm}
        loading={markPaid.isPending}
        title={`Mark ${invoice.number} as paid?`}
        description="A paid invoice is locked for editing. You can mark it unpaid again from the invoices list."
        confirmLabel="Yes, mark as paid"
      >
        <div className="flex items-center justify-between rounded-xl bg-surface px-4 py-3 text-sm">
          <span className="text-muted">{invoice.customer.name}</span>
          <span className="font-display text-base font-bold tabular-nums">{formatMoney(invoice.total)}</span>
        </div>
      </ConfirmDialog>
    </>
  );
}
