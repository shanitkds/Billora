/** Name of the httpOnly cookie that carries the JWT. */
export const AUTH_COOKIE_NAME = 'billora_token';

/** CSRF double-submit: readable cookie + header the frontend copies it into. */
export const CSRF_COOKIE_NAME = 'billora_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';

/** Correlates one request across gateway → service logs. */
export const REQUEST_ID_HEADER = 'x-request-id';

export const INVOICE_STATUS = {
  UNPAID: 'UNPAID',
  PAID: 'PAID',
} as const;
export type InvoiceStatus = (typeof INVOICE_STATUS)[keyof typeof INVOICE_STATUS];

/** BullMQ queue + job names. */
export const NOTIFICATION_QUEUE = 'notifications';
export const JOB_INVOICE_CREATED = 'invoice.created';

/** Socket.IO events and rooms. */
export const SOCKET_EVENTS = {
  NOTIFICATION_NEW: 'notification:new',
} as const;
export const userRoom = (userId: string) => `user:${userId}`;

/**
 * Fixed id of the seeded demo user, so the auth seed (user) and the
 * billing seed (sample customers) line up without calling each other.
 */
export const DEMO_USER_ID = '665f1c2b9d3e4a0012345678';

/**
 * The business time zone (the app bills in INR). Dashboard months are bucketed in it,
 * and "today" for overdue checks is its calendar date.
 */
export const APP_TIMEZONE = 'Asia/Kolkata';
