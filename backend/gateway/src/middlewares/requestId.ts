import { createRequestId } from '../lib/middlewares/requestId';

/**
 * The gateway is the public entry point, so it always CREATES the request id
 * (never trusts one sent by the browser) and forwards it to the services.
 */
export const requestId = createRequestId({ trustIncoming: false });
