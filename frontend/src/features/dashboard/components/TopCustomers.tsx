import { Users } from 'lucide-react';
import Link from 'next/link';
import { Avatar } from '../../../components/ui/Avatar';
import { Card, CardDescription, CardHeader, CardTitle } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/EmptyState';
import { formatMoney } from '../../../lib/money';
import type { TopCustomer } from '../../../services/types';

/** The 5 customers with the highest billed total; each row opens the customer. */
export function TopCustomers({ customers }: { customers: TopCustomer[] }) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div>
          <CardTitle>Top customers</CardTitle>
          <CardDescription>By total billed</CardDescription>
        </div>
      </CardHeader>

      {customers.length === 0 ? (
        <EmptyState icon={Users} title="No customers billed yet" description="Your best customers will show up here." />
      ) : (
        <ol className="divide-y divide-border">
          {customers.map((customer) => (
            <li key={customer.customerId}>
              <Link
                href={`/customers/${customer.customerId}`}
                className="focus-ring flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface"
              >
                <Avatar name={customer.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{customer.name}</p>
                  <p className="text-xs text-muted">
                    {customer.invoiceCount} invoice{customer.invoiceCount === 1 ? '' : 's'}
                    {customer.unpaidAmount > 0 && (
                      <>
                        {' · '}
                        <span className="text-warning">{formatMoney(customer.unpaidAmount)} unpaid</span>
                      </>
                    )}
                  </p>
                </div>
                <span className="text-sm font-semibold whitespace-nowrap tabular-nums">{formatMoney(customer.totalBilled)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
