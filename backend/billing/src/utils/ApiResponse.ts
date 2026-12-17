import type { Response } from 'express';
import type { ErrorCode } from '../constants/errorCodes';
import type { ApiFailure, ApiSuccess, PaginationMeta } from '../lib/types';

/* ───────────── Responses (one JSON envelope everywhere) ───────────── */

export function sendOk<T>(res: Response, data: T, meta?: PaginationMeta): void {
  const body: ApiSuccess<T> = meta ? { success: true, data, meta } : { success: true, data };
  res.status(200).json(body);
}

export function sendCreated<T>(res: Response, data: T): void {
  const body: ApiSuccess<T> = { success: true, data };
  res.status(201).json(body);
}

export function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  details?: Record<string, string[]>,
): void {
  const body: ApiFailure = { success: false, error: { code, message, details } };
  res.status(status).json(body);
}
