'use client';

import { AlertTriangle, ArrowRight, CheckCircle2, Clock, FilePlus2, FileText, IndianRupee } from 'lucide-react';
import Link from 'next/link';
import { PageHeader } from '../../../components/layout/PageHeader';
import { LinkButton } from '../../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { StatCardsSkeleton, TableSkeleton } from '../../../components/ui/Skeleton';
import { formatMoney } from '../../../lib/money';
import { useAuth } from '../../../providers/AuthProvider';
import { InvoiceTable } from '../../invoices/components/InvoiceTable';
import { useDashboardStats } from '../api';
import { MonthlyChart } from './MonthlyChart';
import { PaidProgress } from './PaidProgress';
import { StatCard } from './StatCard';
import { TopCustomers } from './TopCustomers';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardView() {
  const { user } = useAuth();
  const { data: stats, isPending, error, refetch } = useDashboardStats();
  const firstName = user?.name.split(' ')[0];

  const newInvoice = (
    <LinkButton href="/invoices/new" leftIcon={<FilePlus2 className="size-4" aria-hidden />}>
      New invoice
    </LinkButton>
  );

  return (
    <>
      <PageHeader
        title={firstName ? `${greeting()}, ${firstName}` : 'Dashboard'}
        description="Here's how your billing is doing."
        actions={newInvoice}
      />

      {isPending ? (
        <div className="space-y-6">
          <StatCardsSkeleton count={5} />
          <Card>
            <TableSkeleton rows={5} columns={5} />
          </Card>
        </div>
      ) : error ? (
        <Card>
          <ErrorState error={error} onRetry={() => refetch()} title="Could not load the dashboard" />
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5 [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1">
            <StatCard
              label="Invoices"
              value={stats.invoiceCount.toLocaleString('en-IN')}
              hint={`${stats.paidCount} paid · ${stats.unpaidCount} unpaid`}
              icon={FileText}
            />
            <StatCard label="Total billed" value={formatMoney(stats.totalBilled)} hint="All invoices" icon={IndianRupee} />
            <StatCard
              label="Paid"
              value={formatMoney(stats.paidAmount)}
              hint={`${stats.paidCount} invoice${stats.paidCount === 1 ? '' : 's'}`}
              icon={CheckCircle2}
              accent="success"
            />
            <StatCard
              label="Unpaid"
              value={formatMoney(stats.unpaidAmount)}
              hint={`${stats.unpaidCount} awaiting payment`}
              icon={Clock}
              accent="warning"
            />
            <StatCard
              label="Overdue"
              value={formatMoney(stats.overdueAmount)}
              hint={
                stats.overdueCount
                  ? `${stats.overdueCount} invoice${stats.overdueCount === 1 ? '' : 's'} past due date`
                  : 'Nothing overdue'
              }
              icon={AlertTriangle}
              accent={stats.overdueCount ? 'danger' : 'success'}
            />
          </div>

          {stats.invoiceCount > 0 && (
            <Card>
              <CardContent>
                <PaidProgress paid={stats.paidAmount} unpaid={stats.unpaidAmount} />
              </CardContent>
            </Card>
          )}

          <div className="grid gap-6 xl:grid-cols-3">
            <div className="min-w-0 xl:col-span-2">
              <MonthlyChart months={stats.monthly} />
            </div>
            <TopCustomers customers={stats.topCustomers} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Recent invoices</CardTitle>
              {stats.recentInvoices.length > 0 && (
                <Link
                  href="/invoices"
                  className="focus-ring inline-flex items-center gap-1 rounded-md text-sm font-medium text-primary hover:underline"
                >
                  View all <ArrowRight className="size-4" aria-hidden />
                </Link>
              )}
            </CardHeader>
            {stats.recentInvoices.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No invoices yet"
                description="Create your first invoice and it will show up here."
                action={newInvoice}
              />
            ) : (
              <InvoiceTable invoices={stats.recentInvoices} showActions={false} />
            )}
          </Card>
        </div>
      )}
    </>
  );
}
