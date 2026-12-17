'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Avatar } from '../../../components/ui/Avatar';
import { ResponsiveList, Table, TBody, TD, TH, THead, TR } from '../../../components/ui/Table';
import { formatDate } from '../../../lib/format';
import type { Customer } from '../../../services/types';

export function CustomerTable({ customers }: { customers: Customer[] }) {
  const router = useRouter();

  return (
    <ResponsiveList
      items={customers}
      getKey={(customer) => customer.id}
      table={
        <Table>
          <THead>
            <tr>
              <TH>Customer</TH>
              <TH>Email</TH>
              <TH>Phone</TH>
              <TH>Added</TH>
              <TH className="w-10">
                <span className="sr-only">Open</span>
              </TH>
            </tr>
          </THead>
          <TBody>
            {customers.map((customer) => (
              <TR
                key={customer.id}
                onActivate={() => router.push(`/customers/${customer.id}`)}
                aria-label={`Open customer ${customer.name}`}
              >
                <TD>
                  <div className="flex items-center gap-3">
                    <Avatar name={customer.name} />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{customer.name}</p>
                      {customer.companyName && <p className="truncate text-xs text-muted">{customer.companyName}</p>}
                    </div>
                  </div>
                </TD>
                <TD className="text-muted">{customer.email}</TD>
                <TD className="text-muted">{customer.phone ?? '—'}</TD>
                <TD className="whitespace-nowrap text-muted">{formatDate(customer.createdAt)}</TD>
                <TD>
                  <ChevronRight className="size-4 text-muted" aria-hidden />
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      }
      renderCard={(customer) => (
        <Link href={`/customers/${customer.id}`} className="focus-ring flex items-center gap-3 px-4 py-3.5 hover:bg-surface">
          <Avatar name={customer.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{customer.name}</p>
            <p className="truncate text-xs text-muted">
              {customer.companyName ? `${customer.companyName} · ` : ''}
              {customer.email}
            </p>
          </div>
          <ChevronRight className="size-4 text-muted" aria-hidden />
        </Link>
      )}
    />
  );
}
