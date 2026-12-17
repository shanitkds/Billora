import type { InvoiceStatus } from './constants';
import type { ErrorCode } from '../constants/errorCodes';
import type { Paise } from './money';

/* ───────────── API envelope (every endpoint returns one of these) ───────────── */

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiFailure {
  success: false;
  error: {
    code: ErrorCode;
    message: string;
    /** Field errors for validation failures: { "items.0.quantity": ["Must be at least 1"] } */
    details?: Record<string, string[]>;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

/* ───────────── DTOs ───────────── */

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface AddressDto {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface CustomerDto {
  id: string;
  name: string;
  email: string;
  phone?: string;
  companyName?: string;
  gstin?: string;
  address?: AddressDto;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceItemDto {
  description: string;
  quantity: number;
  unitPrice: Paise;
  lineTotal: Paise;
}

export interface InvoiceDto {
  id: string;
  number: string;
  customerId: string;
  /** Snapshot of the customer at invoice time ("Bill to"). */
  customer: Pick<CustomerDto, 'name' | 'email' | 'phone' | 'companyName' | 'gstin' | 'address'>;
  items: InvoiceItemDto[];
  subtotal: Paise;
  total: Paise;
  status: InvoiceStatus;
  dueDate?: string;
  notes?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  invoiceCount: number;
  paidCount: number;
  unpaidCount: number;
  totalBilled: Paise;
  paidAmount: Paise;
  unpaidAmount: Paise;
  recentInvoices: InvoiceDto[];
}

export interface NotificationDto {
  id: string;
  type: string;
  title: string;
  message: string;
  invoiceId?: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationList {
  items: NotificationDto[];
  unreadCount: number;
}

/* ───────────── Queue payloads ───────────── */

export interface InvoiceCreatedJob {
  invoiceId: string;
  userId: string;
  invoiceNumber: string;
  customerName: string;
  total: Paise;
}
