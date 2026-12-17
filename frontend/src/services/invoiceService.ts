import { api } from '../api/apiClient';
import type {
  CreatedInvoice,
  Invoice,
  InvoiceInput,
  InvoiceListParams,
  InvoiceStatus,
  DeleteResult,
  Paginated,
} from './types';

const BASE = '/billing/invoices';

/** Paginated list, filtered by `status` and searched by `q`. */
export async function list(params: InvoiceListParams = {}): Promise<Paginated<Invoice>> {
  const { data, meta } = await api.get<Invoice[]>(BASE, { ...params });
  return {
    items: data,
    meta: meta ?? { page: 1, limit: data.length, total: data.length, totalPages: 1 },
  };
}

export async function getById(id: string): Promise<Invoice> {
  const { data } = await api.get<Invoice>(`${BASE}/${id}`);
  return data;
}

/** Totals are computed by the server; `notificationQueued` says if a notification will follow. */
export async function create(input: InvoiceInput): Promise<CreatedInvoice> {
  const { data } = await api.post<CreatedInvoice>(BASE, input);
  return data;
}

/** Only UNPAID invoices can be edited (a PAID one returns 409 INVOICE_LOCKED). */
export async function update(id: string, input: InvoiceInput): Promise<Invoice> {
  const { data } = await api.put<Invoice>(`${BASE}/${id}`, input);
  return data;
}

/** UNPAID → PAID (the detail page shortcut; `setStatus` goes both ways). */
export async function markPaid(id: string): Promise<Invoice> {
  const { data } = await api.patch<Invoice>(`${BASE}/${id}/pay`);
  return data;
}

/** Either way: PAID stamps `paidAt`, UNPAID clears it (and unlocks editing). */
export async function setStatus(id: string, status: InvoiceStatus): Promise<Invoice> {
  const { data } = await api.patch<Invoice>(`${BASE}/${id}/status`, { status });
  return data;
}

/** Deletes the invoice (any status) and its notifications. */
export async function remove(id: string): Promise<DeleteResult> {
  const { data } = await api.delete<DeleteResult>(`${BASE}/${id}`);
  return data;
}
