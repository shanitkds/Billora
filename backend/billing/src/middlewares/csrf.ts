import { createCsrfProtection } from '../lib/middlewares/csrf';
import { env } from '../config';

/**
 * Billing is where cookie-authenticated WRITES happen (create/edit invoices,
 * mark paid…), so it checks the CSRF token issued by the auth service.
 */
export const csrf = createCsrfProtection(env.JWT_SECRET);
