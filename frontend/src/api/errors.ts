/**
 * Centralised error handling for every API call.
 * The backend always answers `{ success: false, error: { code, message, details? } }` on failure.
 * When there is no such body (gateway down, proxy error page, timeout…) a clear message is chosen
 * from the HTTP status instead of a generic "Something went wrong".
 */

/** Field errors from a 400: { "items.0.quantity": ["Must be at least 1"] } */
export type FieldErrors = Record<string, string[]>;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: FieldErrors,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const SERVER_UNREACHABLE = 'The server is not reachable right now. Please try again in a moment.';

/** Fallback code + message per status, used only when the response has no JSON error. */
function fallbackFor(status: number): { code: string; message: string } {
  if (status === 400) return { code: 'VALIDATION_ERROR', message: 'Some fields are invalid. Please check and try again.' };
  if (status === 401) return { code: 'UNAUTHORIZED', message: 'Your session has expired. Please sign in again.' };
  if (status === 403) return { code: 'FORBIDDEN', message: 'You are not allowed to do that.' };
  if (status === 404) return { code: 'NOT_FOUND', message: 'We could not find what you were looking for.' };
  if (status === 409) return { code: 'CONFLICT', message: 'This change conflicts with the current data. Refresh and try again.' };
  if (status === 429) return { code: 'RATE_LIMITED', message: 'Too many requests. Please wait a moment and try again.' };
  if (status === 503) return { code: 'SERVICE_UNAVAILABLE', message: 'The service is temporarily unavailable. Please try again shortly.' };
  // 500 without a JSON body = the dev proxy / Nginx could not reach the gateway; 502/504 likewise.
  if (status >= 500) return { code: 'SERVICE_UNAVAILABLE', message: SERVER_UNREACHABLE };
  return { code: 'UNKNOWN_ERROR', message: 'Something went wrong. Please try again.' };
}

/** Builds an ApiError from a failed response body (or a status-based fallback when it was not JSON). */
export function toApiError(status: number, body: unknown): ApiError {
  const error = (body as { error?: { code?: string; message?: string; details?: FieldErrors } } | null)
    ?.error;
  const fallback = fallbackFor(status);
  return new ApiError(status, error?.code ?? fallback.code, error?.message ?? fallback.message, error?.details);
}

/** The fetch itself failed (offline, DNS, CORS…). */
export function networkError(): ApiError {
  return new ApiError(0, 'NETWORK_ERROR', 'Could not connect. Check your internet connection and try again.');
}

/** True when the request never reached a working server (offline or gateway down). */
export function isConnectionError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 0 || error.code === 'SERVICE_UNAVAILABLE');
}

/** A user-friendly message for any thrown value – use this in toasts. */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}
