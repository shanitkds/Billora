'use client';

import { Tabs } from '../../../components/ui/Tabs';
import type { InvoiceStatus } from '../../../services/types';

export type StatusFilter = 'ALL' | InvoiceStatus;

interface InvoiceStatusTabsProps {
  value: StatusFilter;
  onChange: (value: StatusFilter) => void;
  counts?: Partial<Record<StatusFilter, number>>;
}

export function InvoiceStatusTabs({ value, onChange, counts }: InvoiceStatusTabsProps) {
  return (
    <Tabs
      label="Filter by status"
      value={value}
      onChange={onChange}
      items={[
        { value: 'ALL', label: 'All', count: counts?.ALL },
        { value: 'UNPAID', label: 'Unpaid', count: counts?.UNPAID },
        { value: 'PAID', label: 'Paid', count: counts?.PAID },
      ]}
    />
  );
}

/** "?status=PAID" -> 'PAID'; anything else -> 'ALL'. */
export function parseStatusFilter(value: string | null): StatusFilter {
  return value === 'PAID' || value === 'UNPAID' ? value : 'ALL';
}
