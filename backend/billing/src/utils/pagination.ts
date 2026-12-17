import type { PaginationMeta } from '../lib/types';

/** Number of documents to skip for a 1-based page. */
export function pageToSkip(page: number, limit: number): number {
  return (page - 1) * limit;
}

export function paginationMeta(page: number, limit: number, total: number): PaginationMeta {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}
