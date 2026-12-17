import { createErrorHandler } from '../lib/middlewares/errorHandler';
import { logger } from '../config';

/** Last middleware: every error → standard JSON envelope (logged with the auth logger). */
export const errorHandler = createErrorHandler(logger);
