'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ApiError, getErrorMessage } from '../../../api/errors';
import { Button } from '../../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { TextField } from '../../../components/ui/Input';
import { TextareaField } from '../../../components/ui/Textarea';
import { applyServerErrors } from '../../../lib/formErrors';
import { formatMoney, previewLineTotal } from '../../../lib/money';
import { useToast } from '../../../providers/ToastProvider';
import type { Invoice } from '../../../services/types';
import { CustomerSelect } from '../../customers/components/CustomerSelect';
import { useCreateInvoice, useUpdateInvoice } from '../api';
import {
  EMPTY_LINE,
  formValuesToInput,
  invoiceFormSchema,
  invoiceToFormValues,
  type InvoiceFormValues,
} from '../forms/invoiceSchema';
import { LineItemsEditor } from './LineItemsEditor';
import { TotalsPanel } from './TotalsPanel';

interface InvoiceFormProps {
  /** Present when editing. */
  invoice?: Invoice;
  /** Pre-selected customer for a new invoice (`/invoices/new?customerId=…`). */
  defaultCustomerId?: string;
}

function newInvoiceDefaults(customerId?: string): InvoiceFormValues {
  return { customerId: customerId ?? '', items: [{ ...EMPTY_LINE }], dueDate: '', notes: '' };
}

export function InvoiceForm({ invoice, defaultCustomerId }: InvoiceFormProps) {
  const isEdit = Boolean(invoice);
  const router = useRouter();
  const toast = useToast();
  const createInvoice = useCreateInvoice();
  const updateInvoice = useUpdateInvoice(invoice?.id ?? '');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const cancelHref = invoice ? `/invoices/${invoice.id}` : '/invoices';

  const {
    control,
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty, isSubmitSuccessful },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues: invoice ? invoiceToFormValues(invoice) : newInvoiceDefaults(defaultCustomerId),
  });

  // Live totals (integer paise, same maths as the server).
  const items = useWatch({ control, name: 'items' }) ?? [];
  const subtotal = items.reduce((sum, item) => sum + previewLineTotal(item?.quantity, item?.unitPrice), 0);

  // Warn before closing the tab with unsaved changes.
  const hasUnsavedChanges = isDirty && !isSubmitSuccessful;
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  const onSubmit = handleSubmit(async (values) => {
    const input = formValuesToInput(values);
    try {
      if (invoice) {
        const saved = await updateInvoice.mutateAsync(input);
        toast.success('Invoice updated', `${saved.number} · ${formatMoney(saved.total)}`);
        router.push(`/invoices/${saved.id}`);
      } else {
        const created = await createInvoice.mutateAsync(input);
        toast.success(`Invoice ${created.number} created`, formatMoney(created.total));
        // cacheComponents keeps this page alive in the background after we leave it,
        // so clear the form now or the next visit to /invoices/new shows this invoice again.
        reset(newInvoiceDefaults(defaultCustomerId));
        router.push(`/invoices/${created.id}`);
      }
    } catch (error) {
      if (error instanceof ApiError && error.code === 'INVOICE_LOCKED') {
        toast.info('This invoice is paid', 'Paid invoices can no longer be edited.');
        router.replace(cancelHref);
        return;
      }
      if (applyServerErrors(error, setError)) {
        toast.error('Please fix the highlighted fields');
        return;
      }
      toast.error(isEdit ? 'Could not save invoice' : 'Could not create invoice', getErrorMessage(error));
    }
  });

  function cancel() {
    if (hasUnsavedChanges) setConfirmLeave(true);
    else router.push(cancelHref);
  }

  const saveLabel = isEdit ? 'Save changes' : 'Create invoice';

  return (
    <form onSubmit={onSubmit} noValidate className="pb-24 lg:pb-0">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Bill to</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_200px]">
              <Controller
                control={control}
                name="customerId"
                render={({ field, fieldState }) => (
                  <CustomerSelect
                    value={field.value}
                    onChange={field.onChange}
                    initialCustomer={invoice ? { id: invoice.customerId, ...invoice.customer } : undefined}
                    error={fieldState.error?.message}
                    disabled={isSubmitting}
                  />
                )}
              />
              <TextField
                label="Due date"
                type="date"
                hint="Optional"
                disabled={isSubmitting}
                error={errors.dueDate?.message}
                {...register('dueDate')}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Line items</CardTitle>
            </CardHeader>
            <CardContent>
              <LineItemsEditor control={control} register={register} errors={errors} disabled={isSubmitting} />
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <TextareaField
                label="Notes"
                hint="Shown on the invoice, e.g. payment terms or bank details."
                rows={3}
                disabled={isSubmitting}
                error={errors.notes?.message}
                {...register('notes')}
              />
            </CardContent>
          </Card>
        </div>

        {/* Desktop: sticky summary with actions */}
        <aside className="hidden lg:sticky lg:top-24 lg:block">
          <TotalsPanel
            subtotal={subtotal}
            total={subtotal}
            itemCount={items.length}
            actions={
              <>
                <Button type="submit" size="lg" loading={isSubmitting} leftIcon={<Save className="size-4" aria-hidden />}>
                  {saveLabel}
                </Button>
                <Button variant="outline" size="lg" onClick={cancel} disabled={isSubmitting}>
                  Cancel
                </Button>
              </>
            }
          />
        </aside>
      </div>

      {/* Mobile/tablet: the total and Save stay visible */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-bg/95 px-4 py-3 shadow-[0_-8px_24px_rgba(15,30,51,0.08)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">Total · {items.length} item{items.length === 1 ? '' : 's'}</p>
            <p className="font-display truncate text-lg font-bold text-primary tabular-nums" aria-live="polite">
              {formatMoney(subtotal)}
            </p>
          </div>
          <Button variant="outline" onClick={cancel} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isEdit ? 'Save' : 'Create'}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onConfirm={() => router.push(cancelHref)}
        title="Discard changes?"
        description="Your unsaved changes to this invoice will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        tone="danger"
      />
    </form>
  );
}
