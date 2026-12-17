import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as invoiceService from '../../services/invoiceService';
import type { Invoice, InvoiceInput, InvoiceListParams, InvoiceStatus } from '../../services/types';
import { customerKeys } from '../customers/api';
import { dashboardKeys } from '../dashboard/api';
import { notificationKeys } from '../notifications/api';

export const invoiceKeys = {
  all: ['invoices'] as const,
  lists: () => [...invoiceKeys.all, 'list'] as const,
  list: (params: InvoiceListParams) => [...invoiceKeys.lists(), params] as const,
  detail: (id: string) => [...invoiceKeys.all, 'detail', id] as const,
};

export function useInvoices(params: InvoiceListParams) {
  return useQuery({
    queryKey: invoiceKeys.list(params),
    queryFn: () => invoiceService.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useInvoice(id: string) {
  return useQuery({ queryKey: invoiceKeys.detail(id), queryFn: () => invoiceService.getById(id) });
}

/** Everything an invoice change can affect: lists, dashboard totals, the customer's page, the bell. */
function useInvalidateAfterInvoiceChange() {
  const queryClient = useQueryClient();
  return (invoice: Invoice) => {
    queryClient.setQueryData(invoiceKeys.detail(invoice.id), invoice);
    void queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() });
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    void queryClient.invalidateQueries({ queryKey: customerKeys.detail(invoice.customerId) });
    // The worker writes the notification a moment later; check again shortly.
    setTimeout(() => void queryClient.invalidateQueries({ queryKey: notificationKeys.all }), 1500);
  };
}

export function useCreateInvoice() {
  const onChanged = useInvalidateAfterInvoiceChange();
  return useMutation({ mutationFn: (input: InvoiceInput) => invoiceService.create(input), onSuccess: onChanged });
}

export function useUpdateInvoice(id: string) {
  const onChanged = useInvalidateAfterInvoiceChange();
  return useMutation({ mutationFn: (input: InvoiceInput) => invoiceService.update(id, input), onSuccess: onChanged });
}

export function useMarkPaid(id: string) {
  const onChanged = useInvalidateAfterInvoiceChange();
  return useMutation({ mutationFn: () => invoiceService.markPaid(id), onSuccess: onChanged });
}

/** PAID ⇄ UNPAID from the list (`PATCH /invoices/:id/status`). */
export function useSetInvoiceStatus() {
  const onChanged = useInvalidateAfterInvoiceChange();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: InvoiceStatus }) => invoiceService.setStatus(id, status),
    onSuccess: onChanged,
  });
}

/** Deletes an invoice; the lists, dashboard, the customer's page and the bell all refresh. */
export function useDeleteInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invoice: Invoice) => invoiceService.remove(invoice.id),
    onSuccess: (_result, invoice) => {
      queryClient.removeQueries({ queryKey: invoiceKeys.detail(invoice.id) });
      void queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      void queryClient.invalidateQueries({ queryKey: customerKeys.detail(invoice.customerId) });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
