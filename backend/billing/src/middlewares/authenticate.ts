import { createAuthenticate } from '../lib/middlewares/authenticate';
import { env } from '../config';

/**
 * Every billing route requires a valid JWT. Billing verifies the token itself
 * instead of trusting the gateway blindly (defense in depth).
 */
export const authenticate = createAuthenticate(env.JWT_SECRET);
