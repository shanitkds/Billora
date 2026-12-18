'use client';

import { AlertTriangle, CheckCircle2, Clock, FileText, IndianRupee } from 'lucide-react';
import { StatCardsSkeleton } from '../../../components/ui/Skeleton';
import { formatMoney } from '../../../lib/money';
import { PaidProgress } from '../../dashboard/components/PaidProgress';
import { StatCard } from '../../dashboard/components/StatCard';
import { useCustomerSummary } from '../api';

/** Invoices, billed, paid, unpaid and due (overdue) for one customer. */
export function CustomerSummaryCards({ customerId }: { customerId: string }) {
  const { data: summary, isPending } = useCustomerSummary(customerId);

  if (isPending || !summary) return <StatCardsSkeleton count={5} />;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5 [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1">
        <StatCard label="Invoices" value={String(summary.invoiceCount)} icon={FileText} />
        <StatCard label="Total billed" value={formatMoney(summary.totalBilled)} icon={IndianRupee} />
        <StatCard label="Paid" value={formatMoney(summary.paidAmount)} icon={CheckCircle2} accent="success" />
        <StatCard label="Unpaid" value={formatMoney(summary.unpaidAmount)} icon={Clock} accent="warning" />
        <StatCard
          label="Due (overdue)"
          value={formatMoney(summary.overdueAmount)}
          hint={
            summary.overdueCount
              ? `${summary.overdueCount} invoice${summary.overdueCount === 1 ? '' : 's'} past due date`
              : 'Nothing overdue'
          }
          icon={AlertTriangle}
          accent={summary.overdueCount ? 'danger' : 'success'}
        />
      </div>
      {summary.invoiceCount > 0 && (
        <div className="rounded-2xl border border-border bg-bg p-5">
          <PaidProgress paid={summary.paidAmount} unpaid={summary.unpaidAmount} title="Payments from this customer" />
        </div>
      )}
    </div>
  );
}
