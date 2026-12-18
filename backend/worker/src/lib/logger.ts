import type { IncomingMessage } from 'node:http';
import { pino, type Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import { REQUEST_ID_HEADER } from './constants';

export type { Logger };

/**
 * Structured JSON logs in production, pretty colored logs in development.
 */
export function createLogger(service: string, level = 'info'): Logger {
  const pretty = process.env.NODE_ENV === 'development';

  return pino({
    name: service,
    level,
    // Never write credentials to the logs (pino-http logs request and response headers).
    redact: {
      paths: [
        'req.headers.cookie',
        'req.headers.authorization',
        'req.headers["x-csrf-token"]',
        'res.headers["set-cookie"]',
      ],
      censor: '[redacted]',
    },
    transport: pretty
      ? {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
        }
      : undefined,
  });
}

/**
 * One log line per HTTP request, tagged with the request id
 * (set earlier by the `requestId` middleware).
 */
export function createHttpLogger(logger: Logger) {
  return pinoHttp({
    logger,
    genReqId: (req: IncomingMessage) => String(req.headers[REQUEST_ID_HEADER] ?? ''),
    autoLogging: { ignore: (req) => req.url?.endsWith('/health') ?? false },
    customLogLevel: (_req, res, err) =>
      err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
  });
}

/**
 * Readable text for an error. A failed connection to "localhost" tries both
 * ::1 and 127.0.0.1 and fails with an AggregateError whose message is empty,
 * so fall back to its code (e.g. ECONNREFUSED).
 */
export function errorText(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const code = (err as NodeJS.ErrnoException).code;
  return err.message || code || err.name;
}
