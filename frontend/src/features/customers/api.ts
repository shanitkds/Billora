import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as customerService from '../../services/customerService';
import type { CustomerListParams } from '../../services/customerService';
import * as invoiceService from '../../services/invoiceService';
import type { CustomerInput, InvoiceStatus } from '../../services/types';
import { dashboardKeys } from '../dashboard/api';
// invoices/api imports customerKeys too; the keys are only read inside callbacks, so the cycle is safe.
import { invoiceKeys } from '../invoices/api';
import { notificationKeys } from '../notifications/api';

export const customerKeys = {
  all: ['customers'] as const,
  lists: () => [...customerKeys.all, 'list'] as const,
  list: (params: CustomerListParams) => [...customerKeys.lists(), params] as const,
  detail: (id: string) => [...customerKeys.all, 'detail', id] as const,
};

export function useCustomers(params: CustomerListParams) {
  return useQuery({
    queryKey: customerKeys.list(params),
    queryFn: () => customerService.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useCustomer(id: string) {
  return useQuery({
    queryKey: customerKeys.detail(id),
    queryFn: () => customerService.getById(id),
    select: (data) => data.customer,
    enabled: Boolean(id),
  });
}

/* ───────── Customer summary + invoices ─────────
 * Both come from the server: totals from `GET /customers/:id/summary`, invoices from the paginated
 * `GET /invoices?customerId=`. Nothing is counted, filtered or sliced in the browser. */

/** Under the customer's detail key, so invalidating the customer refreshes it too. */
const summaryKey = (id: string) => [...customerKeys.detail(id), 'summary'] as const;

export function useCustomerSummary(id: string) {
  return useQuery({ queryKey: summaryKey(id), queryFn: () => customerService.getSummary(id), enabled: Boolean(id) });
}

export interface CustomerInvoiceParams {
  status?: InvoiceStatus;
  page: number;
  limit?: number;
}

/** One page of the customer's invoices. Lives under the invoice list keys, so every invoice change refreshes it. */
export function useCustomerInvoices(customerId: string, { status, page, limit = 5 }: CustomerInvoiceParams) {
  const params = { customerId, status, page, limit };
  return useQuery({
    queryKey: invoiceKeys.list(params),
    queryFn: () => invoiceService.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CustomerInput) => customerService.create(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: customerKeys.lists() }),
  });
}

/**
 * Deletes the customer and (on the server) all of their invoices, so every invoice view,
 * the dashboard totals and the notifications are refreshed too.
 */
export function useDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => customerService.remove(id),
    onSuccess: (_result, id) => {
      // The customer page is still open while the caller navigates away: mark it stale, don't refetch (→ 404).
      void queryClient.invalidateQueries({ queryKey: customerKeys.detail(id), refetchType: 'none' });
      void queryClient.invalidateQueries({ queryKey: customerKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: invoiceKeys.all });
      void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: CustomerInput }) => customerService.update(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: customerKeys.all }),
  });
}
