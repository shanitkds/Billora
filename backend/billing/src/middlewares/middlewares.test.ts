import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../lib/constants';
import { signAccessToken } from '../lib/auth';
import { ApiError } from '../utils/ApiError';
import { sendOk } from '../utils/ApiResponse';
import { createLogger } from '../lib/logger';
import { createAuthenticate } from '../lib/middlewares/authenticate';
import { createCsrfProtection, createCsrfToken } from '../lib/middlewares/csrf';
import { createErrorHandler } from '../lib/middlewares/errorHandler';
import { createMaintenanceMode } from '../lib/middlewares/maintenance';
import { createRateLimiter } from '../lib/middlewares/rateLimit';
import { createRequestId } from '../lib/middlewares/requestId';
import { notFound } from './notFound';
import { validate } from './validate';

const SECRET = 'test-secret-that-is-at-least-32-characters-long';
const USER = { id: '665f1c2b9d3e4a0012345678', email: 'demo@billora.app', name: 'Demo' };
const token = signAccessToken(USER, SECRET, '1h');
const logger = createLogger('test', 'silent');

/** Small app: [middlewares] → handler that echoes what it received → 404 → error handler. */
function buildApp(setup: (app: Express) => void): Express {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  setup(app);
  app.use(notFound);
  app.use(createErrorHandler(logger));
  return app;
}

describe('requestId', () => {
  const app = (trustIncoming: boolean) =>
    buildApp((a) =>
      a.get('/', createRequestId({ trustIncoming }), (req, res) =>
        sendOk(res, { id: req.headers['x-request-id'] }),
      ),
    );

  it('creates an id and returns it in the response header', async () => {
    const res = await request(app(false)).get('/').set('x-request-id', 'from-browser-123');
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body.data.id).toBe(res.headers['x-request-id']);
  });

  it('reuses a forwarded id when trusted', async () => {
    const res = await request(app(true)).get('/').set('x-request-id', 'gateway-id-123');
    expect(res.headers['x-request-id']).toBe('gateway-id-123');
  });
});

describe('authenticate', () => {
  const app = buildApp((a) =>
    a.get('/me', createAuthenticate(SECRET), (req, res) =>
      sendOk(res, { user: req.user, method: req.authMethod }),
    ),
  );

  it('rejects requests without a token (401)', async () => {
    const res = await request(app).get('/me');
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ success: false, error: { code: 'UNAUTHORIZED' } });
  });

  it('rejects a tampered token', async () => {
    const res = await request(app).get('/me').set('Authorization', `Bearer ${token}x`);
    expect(res.status).toBe(401);
  });

  it('accepts the httpOnly cookie', async () => {
    const res = await request(app).get('/me').set('Cookie', `${AUTH_COOKIE_NAME}=${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ user: USER, method: 'cookie' });
  });

  it('accepts a Bearer token', async () => {
    const res = await request(app).get('/me').set('Authorization', `Bearer ${token}`);
    expect(res.body.data.method).toBe('bearer');
  });
});

describe('validate', () => {
  // Same shape as our real routes: validate(params) → validate(query) → validate(body) → controller
  const app = buildApp((a) =>
    a.post(
      '/items/:id',
      validate(z.object({ id: z.string().regex(/^\d+$/, 'Invalid id') }), 'params'),
      validate(z.object({ page: z.coerce.number().default(1) }), 'query'),
      validate(z.object({ name: z.string().min(2, 'Name is too short') })),
      (req, res) => sendOk(res, { params: req.params, query: req.query, body: req.body }),
    ),
  );

  it('passes parsed + transformed values to the handler', async () => {
    const res = await request(app).post('/items/7?page=3').send({ name: 'Acme' });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      params: { id: '7' },
      query: { page: 3 },
      body: { name: 'Acme' },
    });
  });

  it('validates the body by default and returns 400 with field errors', async () => {
    const res = await request(app).post('/items/7').send({ name: 'A' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual({ name: ['Name is too short'] });
  });

  it('rejects bad route params before looking at the body', async () => {
    const res = await request(app).post('/items/abc').send({ name: 'A' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual({ id: ['Invalid id'] });
  });
});

describe('route flow', () => {
  // Mirrors billing: router.use(authenticate, csrf) then
  // router.post(path, writeLimiter, validate(schema), controller)
  const csrfToken = createCsrfToken(USER.id, SECRET);
  const app = buildApp((a) => {
    a.use(createAuthenticate(SECRET), createCsrfProtection(SECRET));
    a.post(
      '/invoices',
      createRateLimiter({ windowMs: 60_000, limit: 100, message: 'Slow down' }),
      validate(z.object({ name: z.string().min(2, 'Name is too short') })),
      async (req, res) => {
        await Promise.resolve();
        if ((req.body as { name: string }).name === 'fail') {
          throw new ApiError(409, 'CONFLICT', 'Async controller failed');
        }
        sendOk(res, req.body);
      },
    );
  });
  const cookies = `${AUTH_COOKIE_NAME}=${token}; ${CSRF_COOKIE_NAME}=${csrfToken}`;

  it('authenticates before validating (no info leaks to anonymous callers)', async () => {
    const res = await request(app).post('/invoices').send({ name: 'A' });
    expect(res.status).toBe(401);
  });

  it('checks CSRF before validating', async () => {
    const res = await request(app).post('/invoices').set('Cookie', cookies).send({ name: 'A' });
    expect(res.status).toBe(403);
  });

  it('reaches validation once authenticated + CSRF-valid', async () => {
    const res = await request(app)
      .post('/invoices')
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({ name: 'A' });
    expect(res.status).toBe(400);
  });

  it('Express 5 forwards async controller errors to errorHandler (no catchAsync needed)', async () => {
    const res = await request(app)
      .post('/invoices')
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({ name: 'fail' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'CONFLICT', message: 'Async controller failed' });
  });
});

describe('csrf', () => {
  const app = buildApp((a) => {
    a.use(createAuthenticate(SECRET), createCsrfProtection(SECRET));
    a.get('/data', (_req, res) => sendOk(res, 'read'));
    a.post('/data', (_req, res) => sendOk(res, 'written'));
  });
  const csrfToken = createCsrfToken(USER.id, SECRET);
  const cookies = `${AUTH_COOKIE_NAME}=${token}; ${CSRF_COOKIE_NAME}=${csrfToken}`;

  it('allows safe methods without a token', async () => {
    const res = await request(app).get('/data').set('Cookie', cookies);
    expect(res.status).toBe(200);
  });

  it('blocks cookie-authenticated writes without the header (403)', async () => {
    const res = await request(app).post('/data').set('Cookie', cookies);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('blocks a token signed for another user', async () => {
    const otherToken = createCsrfToken('aaaaaaaaaaaaaaaaaaaaaaaa', SECRET);
    const res = await request(app)
      .post('/data')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${token}; ${CSRF_COOKIE_NAME}=${otherToken}`)
      .set(CSRF_HEADER_NAME, otherToken);
    expect(res.status).toBe(403);
  });

  it('allows writes when header matches the signed cookie', async () => {
    const res = await request(app)
      .post('/data')
      .set('Cookie', cookies)
      .set(CSRF_HEADER_NAME, csrfToken);
    expect(res.status).toBe(200);
  });

  it('skips the check for Bearer clients', async () => {
    const res = await request(app).post('/data').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

describe('rateLimit', () => {
  it('returns 429 in the JSON envelope once the limit is hit', async () => {
    const app = buildApp((a) =>
      a.get(
        '/',
        createRateLimiter({ windowMs: 60_000, limit: 2, message: 'Slow down' }),
        (_req, res) => sendOk(res, 'ok'),
      ),
    );
    await request(app).get('/');
    await request(app).get('/');
    const res = await request(app).get('/');
    expect(res.status).toBe(429);
    expect(res.body.error).toMatchObject({ code: 'RATE_LIMITED', message: 'Slow down' });
  });

  it('can count only failed requests (login protection)', async () => {
    const app = buildApp((a) =>
      a.post(
        '/login',
        createRateLimiter({ windowMs: 60_000, limit: 1, onlyFailures: true, message: 'Locked' }),
        (req, res) => {
          if ((req.body as { ok?: boolean }).ok) return sendOk(res, 'welcome');
          throw new ApiError(401, 'INVALID_CREDENTIALS', 'Wrong password');
        },
      ),
    );
    expect((await request(app).post('/login').send({ ok: true })).status).toBe(200);
    expect((await request(app).post('/login').send({ ok: true })).status).toBe(200);
    expect((await request(app).post('/login').send({ ok: false })).status).toBe(401);
    expect((await request(app).post('/login').send({ ok: false })).status).toBe(429);
  });
});

describe('maintenance', () => {
  const app = (enabled: boolean) =>
    buildApp((a) => {
      a.get('/health', (_req, res) => sendOk(res, 'ok'));
      a.use(createMaintenanceMode({ enabled, retryAfterSeconds: 120 }));
      a.get('/data', (_req, res) => sendOk(res, 'data'));
    });

  it('answers 503 + Retry-After when enabled, but keeps /health up', async () => {
    const res = await request(app(true)).get('/data');
    expect(res.status).toBe(503);
    expect(res.headers['retry-after']).toBe('120');
    expect(res.body.error.code).toBe('MAINTENANCE');
    expect((await request(app(true)).get('/health')).status).toBe(200);
  });

  it('does nothing when disabled', async () => {
    expect((await request(app(false)).get('/data')).status).toBe(200);
  });
});

describe('notFound + errorHandler', () => {
  const app = buildApp((a) => {
    a.post('/json', (_req, res) => sendOk(res, 'ok'));
    a.get('/dup', () => {
      throw Object.assign(new Error('E11000'), { code: 11000, keyValue: { email: 'x@y.z' } });
    });
    a.get('/boom', () => {
      throw new Error('secret internal detail');
    });
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('maps malformed JSON to 400', async () => {
    const res = await request(app)
      .post('/json')
      .set('Content-Type', 'application/json')
      .send('{bad');
    expect(res.status).toBe(400);
  });

  it('maps a Mongo duplicate key to 409', async () => {
    const res = await request(app).get('/dup');
    expect(res.status).toBe(409);
    expect(res.body.error.details).toEqual({ email: ['This email is already in use'] });
  });

  it('hides internal error details behind a 500', async () => {
    const res = await request(app).get('/boom');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('secret internal detail');
  });
});
