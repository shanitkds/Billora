import { Lock } from 'lucide-react';
import { Logo } from '../../../components/layout/Logo';
import { StatusBadge } from '../../../components/ui/Badge';
import { formatDate, formatDateTime } from '../../../lib/format';
import { formatMoney } from '../../../lib/money';
import type { Address, Invoice } from '../../../services/types';

function addressLines(address?: Address): string[] {
  if (!address) return [];
  const cityLine = [address.city, address.state, address.postalCode].filter(Boolean).join(', ');
  return [address.line1, address.line2, cityLine, address.country].filter((line): line is string => Boolean(line));
}

/** Clean, printable invoice document. */
export function InvoiceView({ invoice }: { invoice: Invoice }) {
  const billTo = invoice.customer;

  return (
    <article className="print-area overflow-hidden rounded-2xl border border-border bg-bg shadow-sm">
      {invoice.status === 'PAID' && (
        <div className="flex items-center gap-2 bg-success-soft px-6 py-2.5 text-sm font-medium text-success print:hidden">
          <Lock className="size-4" aria-hidden />
          Paid on {formatDateTime(invoice.paidAt)} · this invoice is locked
        </div>
      )}

      <div className="p-6 sm:p-10">
        <header className="flex flex-col-reverse gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-widest text-muted uppercase">Invoice</p>
            <h2 className="font-display mt-1 text-3xl font-bold">{invoice.number}</h2>
            <div className="mt-2">
              <StatusBadge invoice={invoice} />
            </div>
          </div>
          <Logo className="text-text" />
        </header>

        <div className="mt-10 grid gap-8 sm:grid-cols-2">
          <section>
            <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">Bill to</h3>
            <p className="mt-2 font-semibold">{billTo.name}</p>
            {billTo.companyName && <p className="text-sm">{billTo.companyName}</p>}
            {addressLines(billTo.address).map((line) => (
              <p key={line} className="text-sm text-muted">
                {line}
              </p>
            ))}
            <p className="text-sm text-muted">{billTo.email}</p>
            {billTo.phone && <p className="text-sm text-muted">{billTo.phone}</p>}
            {billTo.gstin && <p className="mt-1 text-sm">GSTIN: <span className="font-medium">{billTo.gstin}</span></p>}
          </section>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:justify-self-end sm:text-right">
            <dt className="text-muted">Issued</dt>
            <dd className="font-medium">{formatDate(invoice.createdAt)}</dd>
            <dt className="text-muted">Due</dt>
            <dd className="font-medium">{formatDate(invoice.dueDate)}</dd>
            {invoice.paidAt && (
              <>
                <dt className="text-muted">Paid</dt>
                <dd className="font-medium">{formatDate(invoice.paidAt)}</dd>
              </>
            )}
          </dl>
        </div>

        <div className="mt-10 overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="border-b-2 border-text/80 text-left text-xs font-semibold tracking-wide text-muted uppercase">
                <th scope="col" className="py-2.5 pr-4">Description</th>
                <th scope="col" className="py-2.5 pr-4 text-right">Qty</th>
                <th scope="col" className="py-2.5 pr-4 text-right">Unit price</th>
                <th scope="col" className="py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {invoice.items.map((item, index) => (
                <tr key={index}>
                  <td className="py-3 pr-4">{item.description}</td>
                  <td className="py-3 pr-4 text-right tabular-nums">{item.quantity}</td>
                  <td className="py-3 pr-4 text-right tabular-nums">{formatMoney(item.unitPrice)}</td>
                  <td className="py-3 text-right font-medium tabular-nums">{formatMoney(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex justify-end">
          <dl className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd className="tabular-nums">{formatMoney(invoice.subtotal)}</dd>
            </div>
            <div className="flex justify-between border-t-2 border-text/80 pt-3">
              <dt className="font-semibold">Total</dt>
              <dd className="font-display text-xl font-bold tabular-nums">{formatMoney(invoice.total)}</dd>
            </div>
          </dl>
        </div>

        {invoice.notes && (
          <section className="mt-10 rounded-xl bg-surface p-4">
            <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">Notes</h3>
            <p className="mt-1 text-sm whitespace-pre-line">{invoice.notes}</p>
          </section>
        )}
      </div>
    </article>
  );
}
