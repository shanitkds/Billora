import type { ZodError } from 'zod';
import { ERROR_CODES, type ErrorCode } from '../constants/errorCodes';

/** An expected error with an HTTP status – thrown anywhere, turned into JSON by `errorHandler`. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Shorthand factories so code reads naturally: `throw httpErrors.notFound('Invoice')`. */
export const httpErrors = {
  badRequest: (message: string) => new ApiError(400, ERROR_CODES.BAD_REQUEST, message),
  validation: (details: Record<string, string[]>) =>
    new ApiError(400, ERROR_CODES.VALIDATION_ERROR, 'Please check the highlighted fields', details),
  unauthorized: (message = 'Authentication required') =>
    new ApiError(401, ERROR_CODES.UNAUTHORIZED, message),
  notFound: (resource = 'Resource') =>
    new ApiError(404, ERROR_CODES.NOT_FOUND, `${resource} not found`),
  conflict: (message: string, code: ErrorCode = ERROR_CODES.CONFLICT) =>
    new ApiError(409, code, message),
};

/** Turns Zod issues into { "items.0.quantity": ["Quantity must be at least 1"] }. */
export function zodErrorDetails(error: ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join('.') || '_root';
    (details[key] ??= []).push(issue.message);
  }
  return details;
}
