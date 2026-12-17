import { createRequestId } from '../lib/middlewares/requestId';

/** Reuses the request id forwarded by the gateway (for cross-service log tracing). */
export const requestId = createRequestId({ trustIncoming: true });
