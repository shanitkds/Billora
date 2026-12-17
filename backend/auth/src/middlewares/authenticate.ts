import { createAuthenticate } from '../lib/middlewares/authenticate';
import { env } from '../config';

/** Protects `/me`: requires a valid JWT (cookie or Bearer). */
export const authenticate = createAuthenticate(env.JWT_SECRET);
