/**
 * Auth API integration tests: the real Express app + a throw-away in-memory MongoDB.
 * Env comes from vitest.config.ts (test secrets, LOGIN_MAX_ATTEMPTS=3).
 */
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app';
import { env, logger } from './config';
import {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  DEMO_USER_ID,
  REFRESH_COOKIE_NAME,
} from './lib/constants';
import { isValidCsrfToken } from './lib/middlewares/csrf';
import { connectMongo, disconnectMongo } from './lib/mongo';
import { UserModel } from './models/user.model';
import { seedDemoUser } from './seed';
import { hashPassword } from './utils/hash';
import { verifyAccessToken } from './utils/tokens';

const app = createApp();
const DEMO = { email: env.DEMO_EMAIL, password: env.DEMO_PASSWORD };
let mongo: MongoMemoryServer;

beforeAll(async () => {
  // Generous launch timeout: a cold mongod start on CI/Windows can exceed the 10 s default.
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });
  await connectMongo(mongo.getUri(), env.AUTH_DB_NAME, logger);
  await seedDemoUser();
});

afterAll(async () => {
  await disconnectMongo();
  await mongo?.stop();
});

/** `Set-Cookie` headers as a name → raw header map. */
function cookiesOf(res: request.Response): Record<string, string> {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  return Object.fromEntries((raw ?? []).map((line) => [line.split('=')[0]!, line]));
}

/** "name=value" pairs, ready for a `Cookie` request header. */
function cookieHeader(res: request.Response): string {
  return Object.values(cookiesOf(res))
    .map((line) => line.split(';')[0])
    .join('; ');
}

describe('seed', () => {
  it('is idempotent: running it again does not create a second demo user', async () => {
    await seedDemoUser();
    expect(await UserModel.countDocuments({ email: DEMO.email })).toBe(1);
    const user = await UserModel.findOne({ email: DEMO.email }).select('+passwordHash');
    expect(user?.id).toBe(DEMO_USER_ID);
    expect(user?.passwordHash).toMatch(/^\$2[aby]\$12\$/); // bcrypt, 12 rounds, never plain text
  });
});

describe('GET /health', () => {
  it('reports the service and its MongoDB connection, nothing sensitive', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ status: 'ok', service: 'auth', mongo: 'up' });
  });
});

describe('POST /login', () => {
  it('signs in: user + tokens in the body, httpOnly session cookies, readable CSRF cookie', async () => {
    const res = await request(app).post('/login').send(DEMO);

    expect(res.status).toBe(200);
    expect(res.body.data.user).toEqual({ id: DEMO_USER_ID, email: DEMO.email, name: 'Demo User' });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');

    const access = verifyAccessToken(res.body.data.accessToken, env.JWT_SECRET);
    expect(access?.id).toBe(DEMO_USER_ID);
    expect(isValidCsrfToken(res.body.data.csrfToken, DEMO_USER_ID, env.JWT_SECRET)).toBe(true);

    const cookies = cookiesOf(res);
    expect(cookies[AUTH_COOKIE_NAME]).toMatch(/HttpOnly/);
    expect(cookies[AUTH_COOKIE_NAME]).toMatch(/SameSite=Lax/);
    expect(cookies[REFRESH_COOKIE_NAME]).toMatch(/HttpOnly/);
    expect(cookies[CSRF_COOKIE_NAME]).not.toMatch(/HttpOnly/);
  });

  it('accepts the email in any case', async () => {
    const res = await request(app)
      .post('/login')
      .send({ ...DEMO, email: DEMO.email.toUpperCase() });
    expect(res.status).toBe(200);
  });

  it('gives the same 401 for a wrong password and an unknown email (no user enumeration)', async () => {
    const wrongPassword = await request(app)
      .post('/login')
      .send({ ...DEMO, password: 'nope' });
    const unknownEmail = await request(app)
      .post('/login')
      .send({ email: 'nobody@billora.app', password: 'nope' });

    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(cookiesOf(res)[AUTH_COOKIE_NAME]).toBeUndefined();
    }
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it('rejects an invalid body with 400 and field details', async () => {
    const res = await request(app).post('/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(res.body.error.details)).toEqual(
      expect.arrayContaining(['email', 'password']),
    );
  });

  it('rejects malformed JSON with 400', async () => {
    const res = await request(app)
      .post('/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it(`locks an email after ${env.LOGIN_MAX_ATTEMPTS} failed logins, even for the right password`, async () => {
    const email = 'lockout@billora.app';
    await UserModel.create({ email, name: 'Lock', passwordHash: await hashPassword('Right@123') });

    for (let i = 0; i < env.LOGIN_MAX_ATTEMPTS; i += 1) {
      const res = await request(app).post('/login').send({ email, password: 'wrong' });
      expect(res.status).toBe(401);
    }
    const locked = await request(app).post('/login').send({ email, password: 'Right@123' });
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe('RATE_LIMITED');

    // Other accounts are unaffected.
    expect((await request(app).post('/login').send(DEMO)).status).toBe(200);
  });
});

describe('GET /me (protected route)', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).get('/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 for a tampered or refresh token', async () => {
    const login = await request(app).post('/login').send(DEMO);
    const { accessToken, refreshToken } = login.body.data as Record<string, string>;

    const tampered = await request(app).get('/me').set('Authorization', `Bearer ${accessToken}x`);
    const refreshAsAccess = await request(app)
      .get('/me')
      .set('Authorization', `Bearer ${refreshToken}`);
    expect(tampered.status).toBe(401);
    expect(refreshAsAccess.status).toBe(401);
  });

  it('works with the session cookie (browser) and with a Bearer token (API clients)', async () => {
    const login = await request(app).post('/login').send(DEMO);

    const byCookie = await request(app).get('/me').set('Cookie', cookieHeader(login));
    const byBearer = await request(app)
      .get('/me')
      .set('Authorization', `Bearer ${login.body.data.accessToken}`);

    for (const res of [byCookie, byBearer]) {
      expect(res.status).toBe(200);
      expect(res.body.data.user.id).toBe(DEMO_USER_ID);
      // A fresh CSRF token in the body: the frontend needs it when the API is on another origin.
      expect(isValidCsrfToken(res.body.data.csrfToken, DEMO_USER_ID, env.JWT_SECRET)).toBe(true);
    }
  });
});

describe('POST /refresh and /logout', () => {
  it('rotates every token from the refresh cookie', async () => {
    const login = await request(app).post('/login').send(DEMO);
    const res = await request(app).post('/refresh').set('Cookie', cookieHeader(login));

    expect(res.status).toBe(200);
    expect(Object.keys(cookiesOf(res))).toEqual(
      expect.arrayContaining([AUTH_COOKIE_NAME, REFRESH_COOKIE_NAME, CSRF_COOKIE_NAME]),
    );
    expect(verifyAccessToken(res.body.data.accessToken, env.JWT_SECRET)?.id).toBe(DEMO_USER_ID);
  });

  it('accepts the refresh token in the body (Postman/curl)', async () => {
    const login = await request(app).post('/login').send(DEMO);
    const res = await request(app)
      .post('/refresh')
      .send({ refreshToken: login.body.data.refreshToken });
    expect(res.status).toBe(200);
  });

  it('refuses an access token used as a refresh token, and clears the cookies', async () => {
    const login = await request(app).post('/login').send(DEMO);
    const res = await request(app)
      .post('/refresh')
      .send({ refreshToken: login.body.data.accessToken });

    expect(res.status).toBe(401);
    expect(cookiesOf(res)[AUTH_COOKIE_NAME]).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it('logout clears all three auth cookies', async () => {
    const res = await request(app).post('/logout');
    expect(res.status).toBe(200);
    const cookies = cookiesOf(res);
    for (const name of [AUTH_COOKIE_NAME, REFRESH_COOKIE_NAME, CSRF_COOKIE_NAME]) {
      expect(cookies[name]).toMatch(/Expires=Thu, 01 Jan 1970/);
    }
  });
});

describe('unknown routes', () => {
  it('answer 404 in the JSON envelope', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, error: { code: 'NOT_FOUND' } });
  });
});
