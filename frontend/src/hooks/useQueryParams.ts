'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

/**
 * Filters, search and page live in the URL (?status=PAID&q=acme&page=2), so links,
 * refresh and the Back button keep the view. Empty values are removed from the URL.
 */
export function useQueryParams() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const get = useCallback((key: string) => searchParams.get(key), [searchParams]);

  const getPage = useCallback(() => {
    const page = Number(searchParams.get('page'));
    return Number.isInteger(page) && page > 0 ? page : 1;
  }, [searchParams]);

  const set = useCallback(
    (updates: Record<string, string | number | undefined>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined || value === '' || (key === 'page' && value === 1)) next.delete(key);
        else next.set(key, String(value));
      }
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [searchParams, router, pathname],
  );

  return { get, getPage, set };
}
