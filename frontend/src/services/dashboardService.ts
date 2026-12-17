import { api } from '../api/apiClient';
import type { DashboardStats } from './types';

/** Counts, paise totals and the 5 most recent invoices. */
export async function getStats(): Promise<DashboardStats> {
  const { data } = await api.get<DashboardStats>('/billing/dashboard');
  return data;
}
