import { createErrorHandler } from '../lib/middlewares/errorHandler';
import { logger } from '../config';

/** Last middleware: gateway-level errors → standard JSON envelope. */
export const errorHandler = createErrorHandler(logger);
