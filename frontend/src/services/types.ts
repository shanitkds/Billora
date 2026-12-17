/**
 * API shapes used by the services. They mirror the backend's `lib/types.ts`
 * (auth + billing). Money is always integer paise.
 */

export type Paise = number;

export type InvoiceStatus = 'UNPAID' | 'PAID';

/* ───────────── Envelope ───────────── */

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  meta: PaginationMeta;
}

/* ───────────── Auth ───────────── */

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResult {
  user: AuthUser;
  csrfToken: string;
}

/* ───────────── Customers ───────────── */

export interface Address {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  companyName?: string;
  gstin?: string;
  address?: Address;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/** Empty strings are allowed: the server treats "" as "not set". */
export interface CustomerInput {
  name: string;
  email: string;
  phone?: string;
  companyName?: string;
  gstin?: string;
  address?: Address;
  notes?: string;
}

export interface CustomerWithInvoices {
  customer: Customer;
  invoices: Invoice[];
}

/* ───────────── Invoices ───────────── */

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: Paise;
  lineTotal: Paise;
}

export interface Invoice {
  id: string;
  number: string;
  customerId: string;
  /** Snapshot of the customer at invoice time ("Bill to"). */
  customer: Pick<Customer, 'name' | 'email' | 'phone' | 'companyName' | 'gstin' | 'address'>;
  items: InvoiceItem[];
  subtotal: Paise;
  total: Paise;
  status: InvoiceStatus;
  dueDate?: string;
  notes?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
}

/** Prices are sent as strings ("125.50"); the server converts them to paise and computes totals. */
export interface InvoiceItemInput {
  description: string;
  quantity: number;
  unitPrice: string;
}

export interface InvoiceInput {
  customerId: string;
  items: InvoiceItemInput[];
  dueDate?: string;
  notes?: string;
}

export interface InvoiceListParams {
  status?: InvoiceStatus;
  q?: string;
  /** Only this customer's invoices. */
  customerId?: string;
  page?: number;
  limit?: number;
}

/** Create response: the invoice plus whether the notification job was queued. */
export type CreatedInvoice = Invoice & { notificationQueued: boolean };

/** Response of every DELETE. */
export interface DeleteResult {
  deleted: true;
  id: string;
}

/** Deleting a customer also deletes their invoices. */
export type CustomerDeleteResult = DeleteResult & { invoicesDeleted: number };

/* ───────────── Dashboard ───────────── */

/** Counts + paise totals; the same shape for the dashboard and one customer's summary. */
export interface InvoiceTotals {
  invoiceCount: number;
  paidCount: number;
  unpaidCount: number;
  totalBilled: Paise;
  paidAmount: Paise;
  unpaidAmount: Paise;
  /** UNPAID with a due date before today. */
  overdueCount: number;
  overdueAmount: Paise;
}

/** One month of the dashboard trend; `billed = paid + unpaid`. */
export interface MonthlyTotals {
  /** "YYYY-MM" */
  month: string;
  invoiceCount: number;
  billed: Paise;
  paid: Paise;
  unpaid: Paise;
}

export interface TopCustomer {
  customerId: string;
  name: string;
  invoiceCount: number;
  totalBilled: Paise;
  unpaidAmount: Paise;
}

export interface DashboardStats extends InvoiceTotals {
  /** Always the last 6 months, oldest first. */
  monthly: MonthlyTotals[];
  /** Up to 5, highest billed first. */
  topCustomers: TopCustomer[];
  recentInvoices: Invoice[];
}

/* ───────────── Notifications ───────────── */

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  invoiceId?: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationList {
  items: Notification[];
  unreadCount: number;
}
