import type { RequestHandler } from 'express';
import { ERROR_CODES } from '../constants/errorCodes';
import { sendError } from '../utils/ApiResponse';

/** Registered after all routes: any unmatched request gets a JSON 404. */
export const notFound: RequestHandler = (req, res) => {
  sendError(res, 404, ERROR_CODES.NOT_FOUND, `Route ${req.method} ${req.path} not found`);
};
