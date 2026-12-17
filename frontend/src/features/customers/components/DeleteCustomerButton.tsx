'use client';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { getErrorMessage } from '../../../api/errors';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { useDisclosure } from '../../../hooks/useDisclosure';
import { useToast } from '../../../providers/ToastProvider';
import type { Customer } from '../../../services/types';
import { useCustomerSummary, useDeleteCustomer } from '../api';

const plural = (count: number) => `${count} invoice${count === 1 ? '' : 's'}`;

/** Deletes the customer and ALL of their invoices, after a confirm that says how many. */
export function DeleteCustomerButton({ customer }: { customer: Customer }) {
  const dialog = useDisclosure();
  const deleteCustomer = useDeleteCustomer();
  const { data: summary } = useCustomerSummary(customer.id);
  const toast = useToast();
  const router = useRouter();

  const invoiceCount = summary?.invoiceCount ?? 0;

  function confirm() {
    deleteCustomer.mutate(customer.id, {
      onSuccess: ({ invoicesDeleted }) => {
        toast.success(
          `${customer.name} deleted`,
          invoicesDeleted > 0 ? `${plural(invoicesDeleted)} deleted too.` : 'They had no invoices.',
        );
        dialog.close();
        router.replace('/customers');
      },
      onError: (error) => {
        toast.error('Could not delete the customer', getErrorMessage(error));
        dialog.close();
      },
    });
  }

  return (
    <>
      <Button
        variant="outline"
        className="text-danger hover:bg-danger-soft"
        onClick={dialog.open}
        leftIcon={<Trash2 className="size-4" aria-hidden />}
      >
        Delete
      </Button>
      <ConfirmDialog
        open={dialog.isOpen}
        onClose={dialog.close}
        onConfirm={confirm}
        loading={deleteCustomer.isPending}
        tone="danger"
        title={`Delete ${customer.name}?`}
        description={
          invoiceCount > 0
            ? `Their ${plural(invoiceCount)} will be deleted as well. This can't be undone.`
            : "This customer has no invoices. This can't be undone."
        }
        confirmLabel={invoiceCount > 0 ? `Delete customer and ${plural(invoiceCount)}` : 'Delete customer'}
      />
    </>
  );
}
