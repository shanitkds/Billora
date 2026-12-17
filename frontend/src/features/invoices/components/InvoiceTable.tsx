'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StatusBadge } from '../../../components/ui/Badge';
import { ResponsiveList, Table, TBody, TD, TH, THead, TR } from '../../../components/ui/Table';
import { formatDate } from '../../../lib/format';
import { formatMoney } from '../../../lib/money';
import type { Invoice } from '../../../services/types';
import { InvoiceRowActions } from './InvoiceRowActions';

interface InvoiceTableProps {
  invoices: Invoice[];
  /** Hide the customer column (e.g. on the customer's own page). */
  showCustomer?: boolean;
  /** Status toggle + delete on each row (off for compact lists such as the dashboard). */
  showActions?: boolean;
}

/** Invoice list: a table from md up, tappable cards on phones. Rows open the invoice; each has status + delete actions. */
export function InvoiceTable({ invoices, showCustomer = true, showActions = true }: InvoiceTableProps) {
  const router = useRouter();
  const open = (invoice: Invoice) => router.push(`/invoices/${invoice.id}`);

  return (
    <ResponsiveList
      items={invoices}
      getKey={(invoice) => invoice.id}
      table={
        <Table>
          <THead>
            <tr>
              <TH>Invoice</TH>
              {showCustomer && <TH>Customer</TH>}
              <TH>Issued</TH>
              <TH>Due</TH>
              <TH className="text-right">Amount</TH>
              <TH>Status</TH>
              {showActions && (
                <TH className="text-right">
                  <span className="sr-only">Actions</span>
                </TH>
              )}
            </tr>
          </THead>
          <TBody>
            {invoices.map((invoice) => (
              <TR key={invoice.id} onActivate={() => open(invoice)} aria-label={`Open invoice ${invoice.number}`}>
                <TD className="font-semibold whitespace-nowrap text-primary">{invoice.number}</TD>
                {showCustomer && (
                  <TD>
                    <p className="font-medium">{invoice.customer.name}</p>
                    <p className="text-xs text-muted">{invoice.customer.companyName ?? invoice.customer.email}</p>
                  </TD>
                )}
                <TD className="whitespace-nowrap text-muted">{formatDate(invoice.createdAt)}</TD>
                <TD className="whitespace-nowrap text-muted">{formatDate(invoice.dueDate)}</TD>
                <TD className="text-right font-semibold whitespace-nowrap tabular-nums">{formatMoney(invoice.total)}</TD>
                <TD>
                  <StatusBadge invoice={invoice} />
                </TD>
                {showActions && (
                  <TD className="py-2">
                    <InvoiceRowActions invoice={invoice} />
                  </TD>
                )}
              </TR>
            ))}
          </TBody>
        </Table>
      }
      renderCard={(invoice) => (
        <div className="flex flex-col gap-2 px-4 py-3.5 hover:bg-surface">
          <Link href={`/invoices/${invoice.id}`} className="focus-ring -m-1 flex items-center gap-3 rounded-lg p-1">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-primary">{invoice.number}</span>
                <StatusBadge invoice={invoice} />
              </div>
              {showCustomer && <p className="mt-0.5 truncate text-sm font-medium">{invoice.customer.name}</p>}
              <p className="text-xs text-muted">
                {formatDate(invoice.createdAt)}
                {invoice.dueDate && ` · Due ${formatDate(invoice.dueDate)}`}
              </p>
            </div>
            <span className="font-semibold tabular-nums">{formatMoney(invoice.total)}</span>
            <ChevronRight className="size-4 text-muted" aria-hidden />
          </Link>
          {showActions && <InvoiceRowActions invoice={invoice} />}
        </div>
      )}
    />
  );
}
