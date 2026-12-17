import { createMaintenanceMode } from '../lib/middlewares/maintenance';
import { env } from '../config';

/** GATEWAY_MAINTENANCE=true → one switch takes the whole API offline with a friendly 503. */
export const maintenance = createMaintenanceMode({ enabled: env.GATEWAY_MAINTENANCE });
