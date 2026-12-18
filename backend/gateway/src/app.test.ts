/**
 * Gateway routing tests: the real gateway app in front of two stub services that
 * echo what they receive. Proves path rewriting, untouched bodies, request-id
 * propagation, a clean 503 when a service is down, and CORS for the web domain.
 */
import express from 'express';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

const WEB_ORIGIN = 'https://candidate3.kabanitech.com';

/** A fake service: echoes method, path, headers and raw body as JSON. */
function startStub(name: string): Promise<{ server: Server; url: string }> {
  const stub = express();
  stub.use(express.text({ type: '*/*' }));
  stub.all('/{*path}', (req, res) => {
    res.cookie('stub_cookie', name, { httpOnly: true });
    res.status(req.path === '/teapot' ? 418 : 200).json({
      service: name,
      method: req.method,
      path: req.originalUrl,
      requestId: req.get('x-request-id'),
      forwardedFor: req.get('x-forwarded-for'),
      body: typeof req.body === 'string' ? req.body : undefined,
    });
  });
  const server = createServer(stub);
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () =>
      resolve({ server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }),
    ),
  );
}

const auth = await startStub('auth');
const billing = await startStub('billing');
process.env.AUTH_SERVICE_URL = auth.url;
process.env.BILLING_SERVICE_URL = billing.url;

// Imported after the env is set: config is read at import time.
const { createGatewayApp } = await import('./app');
const app = createGatewayApp();

afterAll(() => {
  auth.server.close();
  billing.server.close();
});

describe('routing', () => {
  it('serves its own health check', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ status: 'ok', service: 'gateway' });
  });

  it('forwards /api/auth/* to the auth service without the prefix', async () => {
    const res = await request(app).get('/api/auth/me?x=1');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ service: 'auth', method: 'GET', path: '/me?x=1' });
  });

  it('forwards /api/billing/* with the body untouched and passes cookies back', async () => {
    const payload = JSON.stringify({ items: [{ unitPrice: '125.50' }] });
    const res = await request(app)
      .post('/api/billing/invoices')
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res.body).toMatchObject({ service: 'billing', method: 'POST', path: '/invoices' });
    expect(res.body.body).toBe(payload);
    expect(String(res.headers['set-cookie'])).toContain('stub_cookie=billing');
  });

  it('passes upstream status codes through', async () => {
    const res = await request(app).get('/api/billing/teapot');
    expect(res.status).toBe(418);
  });

  it('creates one request id, returns it, and sends it to the service', async () => {
    const res = await request(app).get('/api/auth/me').set('x-request-id', 'spoofed-by-client');
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body.requestId).toBe(res.headers['x-request-id']);
    expect(res.body.forwardedFor).toBeTruthy();
  });

  it('answers unknown paths with a JSON 404', async () => {
    const res = await request(app).get('/api/unknown');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, error: { code: 'NOT_FOUND' } });
  });
});

describe('CORS and headers (web and API on different subdomains)', () => {
  it('allows the web origin with credentials', async () => {
    const res = await request(app).get('/api/health').set('Origin', WEB_ORIGIN);
    expect(res.headers['access-control-allow-origin']).toBe(WEB_ORIGIN);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('answers the preflight for a write with the CSRF header', async () => {
    const res = await request(app)
      .options('/api/billing/invoices')
      .set('Origin', WEB_ORIGIN)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,x-csrf-token');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(WEB_ORIGIN);
    expect(res.headers['access-control-allow-headers']).toMatch(/x-csrf-token/i);
  });

  it('does not allow other origins', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('lets same-site pages read responses and sends security headers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['cross-origin-resource-policy']).toBe('same-site');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('a service that is down', () => {
  it('becomes a clean 503 SERVICE_UNAVAILABLE', async () => {
    await new Promise((resolve) => billing.server.close(resolve));
    const res = await request(app).get('/api/billing/invoices');
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ success: false, error: { code: 'SERVICE_UNAVAILABLE' } });
  });
});
