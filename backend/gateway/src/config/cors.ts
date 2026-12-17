import type { CorsOptions } from 'cors';
import { env } from './env';

/** Only these browser origins may call the API, and they may send cookies. */
export const corsOptions: CorsOptions = { origin: env.CORS_ORIGIN, credentials: true };
