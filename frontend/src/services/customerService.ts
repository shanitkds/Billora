import { api } from '../api/apiClient';
import type {
  Customer,
  CustomerDeleteResult,
  CustomerInput,
  CustomerWithInvoices,
  InvoiceTotals,
  Paginated,
} from './types';

const BASE = '/billing/customers';

export interface CustomerListParams {
  q?: string;
  page?: number;
  limit?: number;
}

/** One page of the current user's customers. Searched (`q`: name, email, company) and paginated by the server. */
export async function list({ q, page = 1, limit = 10 }: CustomerListParams = {}): Promise<Paginated<Customer>> {
  const { data, meta } = await api.get<Customer[]>(BASE, { q, page, limit });
  return { items: data, meta: meta ?? { page, limit, total: data.length, totalPages: 1 } };
}

/** One customer together with their invoices. */
export async function getById(id: string): Promise<CustomerWithInvoices> {
  const { data } = await api.get<CustomerWithInvoices>(`${BASE}/${id}`);
  return data;
}

/** Counts and totals (incl. overdue) of one customer's invoices, computed by the server. */
export async function getSummary(id: string): Promise<InvoiceTotals> {
  const { data } = await api.get<InvoiceTotals>(`${BASE}/${id}/summary`);
  return data;
}

export async function create(input: CustomerInput): Promise<Customer> {
  const { data } = await api.post<Customer>(BASE, input);
  return data;
}

export async function update(id: string, input: CustomerInput): Promise<Customer> {
  const { data } = await api.put<Customer>(`${BASE}/${id}`, input);
  return data;
}

/** Deletes the customer AND all of their invoices; `invoicesDeleted` says how many went with it. */
export async function remove(id: string): Promise<CustomerDeleteResult> {
  const { data } = await api.delete<CustomerDeleteResult>(`${BASE}/${id}`);
  return data;
}
