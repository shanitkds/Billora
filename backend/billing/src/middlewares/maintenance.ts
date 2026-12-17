import { createMaintenanceMode } from '../lib/middlewares/maintenance';
import { env } from '../config';

/**
 * BILLING_MAINTENANCE=true → billing answers 503 while auth keeps working,
 * e.g. during an invoice data migration.
 */
export const maintenance = createMaintenanceMode({ enabled: env.BILLING_MAINTENANCE });
