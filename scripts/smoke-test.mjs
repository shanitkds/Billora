#!/usr/bin/env node
/**
 * Billora end-to-end smoke test. Talks to a running stack exactly like a browser on the
 * web domain would: cookies + CSRF header + Origin, and Socket.IO over WebSocket.
 *
 *   node scripts/smoke-test.mjs                       # local test stack (docker-compose.test.yml)
 *   WEB_URL=https://candidate3.kabanitech.com API_URL=https://candidate3-api.kabanitech.com \
 *   SMOKE_EMAIL=... SMOKE_PASSWORD=... SMOKE_WRITE=false node scripts/smoke-test.mjs
 *
 * Env:
 *   WEB_URL / API_URL        default http://localhost:3000 / http://localhost:4000
 *   SMOKE_EMAIL / _PASSWORD  default: the seeded demo account (only seeded in test stacks)
 *   SMOKE_WRITE              "true" (default) also creates a customer + invoice and waits for
 *                            the real-time notification (Redis -> worker -> Socket.IO).
 *                            Use "false" against production to stay read-only.
 *   SMOKE_SKIP_LOGIN         "true": only the public checks (health, web, CORS, socket refusal)
 *   SMOKE_STATE_FILE         where the created invoice id is saved (for --check-persistence)
 *
 *   node scripts/smoke-test.mjs --check-persistence   # after a restart: the saved invoice still exists
 *
 * Exit code 0 = every check passed. Secrets and tokens are never printed.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { io } from 'socket.io-client';

const WEB_URL = (process.env.WEB_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
const API_URL = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');
const EMAIL = process.env.SMOKE_EMAIL ?? 'demo@billora.app';
const PASSWORD = process.env.SMOKE_PASSWORD ?? 'Demo@12345';
const WRITE = (process.env.SMOKE_WRITE ?? 'true') === 'true';
const SKIP_LOGIN = process.env.SMOKE_SKIP_LOGIN === 'true';
const STATE_FILE = process.env.SMOKE_STATE_FILE ?? '.smoke-state.json';
const CHECK_PERSISTENCE = process.argv.includes('--check-persistence');

let failures = 0;
const results = [];

async function check(name, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    results.push({ name, ok: true });
    console.log(`  PASS  ${name}${detail ? ` - ${detail}` : ''} (${Date.now() - started} ms)`);
  } catch (err) {
    failures += 1;
    results.push({ name, ok: false });
    console.log(`  FAIL  ${name} - ${err instanceof Error ? err.message : String(err)}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/** A tiny cookie jar + fetch that behaves like the browser on WEB_URL. */
const jar = new Map();
let csrfToken;

async function api(method, path, body) {
  const headers = { Accept: 'application/json', Origin: WEB_URL };
  if (jar.size) headers.Cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;

  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  for (const line of res.headers.getSetCookie()) {
    const [pair] = line.split(';');
    const index = pair.indexOf('=');
    const name = pair.slice(0, index);
    const value = pair.slice(index + 1);
    if (/expires=thu, 01 jan 1970/i.test(line) || value === '') jar.delete(name);
    else jar.set(name, value);
  }
  const json = await res.json().catch(() => null);
  if (json?.data?.csrfToken) csrfToken = json.data.csrfToken;
  return { status: res.status, headers: res.headers, json };
}

function connectSocket(options = {}) {
  return new Promise((resolve, reject) => {
    const socket = io(API_URL, {
      reconnection: false,
      timeout: 10_000,
      extraHeaders: { Origin: WEB_URL, ...(options.cookie ? { Cookie: options.cookie } : {}) },
      ...options.io,
    });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (err) => {
      socket.close();
      reject(err);
    });
  });
}

const cookieHeader = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');

async function login() {
  const res = await api('POST', '/auth/login', { email: EMAIL, password: PASSWORD });
  assert(res.status === 200, `expected 200, got ${res.status} ${res.json?.error?.code ?? ''}`);
  assert(jar.has('billora_token') && jar.has('billora_refresh'), 'session cookies not set');
  assert(csrfToken, 'no csrfToken in the response body');
  return `signed in as ${res.json.data.user.email}`;
}

async function persistenceCheck() {
  const { invoiceId } = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
  console.log(`Persistence check against ${API_URL} (invoice ${invoiceId})`);
  await check('login after restart', login);
  await check('invoice created before the restart still exists', async () => {
    const res = await api('GET', `/billing/invoices/${invoiceId}`);
    assert(res.status === 200, `expected 200, got ${res.status}`);
    return res.json.data.number;
  });
  await check('its notification is still stored', async () => {
    const res = await api('GET', '/billing/notifications');
    assert(res.status === 200, `expected 200, got ${res.status}`);
    assert(res.json.data.items.some((n) => n.invoiceId === invoiceId), 'notification missing');
  });
}

async function fullRun() {
  console.log(`Smoke test: web ${WEB_URL}  api ${API_URL}  write=${WRITE}`);

  // ---- public checks
  await check('web answers /login with HTML', async () => {
    const res = await fetch(`${WEB_URL}/login`, { signal: AbortSignal.timeout(15_000) });
    assert(res.status === 200, `expected 200, got ${res.status}`);
    assert((res.headers.get('content-type') ?? '').includes('text/html'), 'not HTML');
  });

  await check('gateway health', async () => {
    const res = await api('GET', '/health');
    assert(res.status === 200 && res.json?.data?.status === 'ok', `got ${res.status}`);
    return res.json.data.service;
  });

  await check('CORS allows the web origin with credentials', async () => {
    const res = await api('GET', '/health');
    assert(res.headers.get('access-control-allow-origin') === WEB_URL, 'wrong allow-origin');
    assert(res.headers.get('access-control-allow-credentials') === 'true', 'no credentials');
  });

  await check('protected route without a session -> 401', async () => {
    const res = await api('GET', '/billing/invoices');
    assert(res.status === 401, `expected 401, got ${res.status}`);
  });

  await check('unknown API route -> JSON 404', async () => {
    const res = await api('GET', '/does-not-exist');
    assert(res.status === 404 && res.json?.success === false, `got ${res.status}`);
  });

  await check('Socket.IO refuses a connection without a session', async () => {
    try {
      const socket = await connectSocket({ io: { transports: ['websocket'] } });
      socket.close();
    } catch (err) {
      assert(err.message === 'UNAUTHORIZED', `unexpected error: ${err.message}`);
      return 'UNAUTHORIZED';
    }
    throw new Error('connection was accepted');
  });

  if (SKIP_LOGIN) return;

  // ---- authenticated checks
  await check('login (cookies + CSRF token)', login);

  await check('GET /auth/me with the session cookie', async () => {
    const res = await api('GET', '/auth/me');
    assert(res.status === 200 && res.json.data.user.email === EMAIL.toLowerCase(), `got ${res.status}`);
  });

  await check('billing: dashboard, customers and invoices load', async () => {
    for (const path of ['/billing/dashboard', '/billing/customers', '/billing/invoices']) {
      const res = await api('GET', path);
      assert(res.status === 200, `${path} -> ${res.status}`);
    }
  });

  await check('a write without the CSRF header is refused (403)', async () => {
    const saved = csrfToken;
    csrfToken = undefined;
    const res = await api('PATCH', '/billing/notifications/read-all');
    csrfToken = saved;
    assert(res.status === 403, `expected 403, got ${res.status}`);
  });

  let socket;
  await check('Socket.IO connects with the session cookie and upgrades to WebSocket', async () => {
    socket = await connectSocket({ cookie: cookieHeader() }); // polling first, then upgrade
    if (socket.io.engine.transport.name !== 'websocket') {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('no WebSocket upgrade within 10 s')), 10_000);
        socket.io.engine.once('upgrade', () => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
    return `transport=${socket.io.engine.transport.name}`;
  });

  if (WRITE) {
    let customerId;
    let invoiceId;
    let notificationPromise;
    await check('create a customer (CSRF-protected write)', async () => {
      const res = await api('POST', '/billing/customers', {
        name: 'Smoke Test Customer',
        email: `smoke-${Date.now()}@example.com`,
      });
      assert(res.status === 201, `expected 201, got ${res.status} ${res.json?.error?.code ?? ''}`);
      customerId = res.json.data.id;
    });

    await check('create an invoice: totals computed on the server, job queued', async () => {
      const notification = new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('no notification:new within 20 s')), 20_000);
        socket?.on('notification:new', (payload) => {
          if (payload.invoiceId === invoiceId) {
            clearTimeout(timer);
            resolve(payload);
          }
        });
      });
      notification.catch(() => undefined); // awaited by the next check

      const res = await api('POST', '/billing/invoices', {
        customerId,
        items: [
          { description: 'Smoke item', quantity: 3, unitPrice: '0.10' },
          { description: 'Smoke service', quantity: 1, unitPrice: '125.50' },
        ],
      });
      assert(res.status === 201, `expected 201, got ${res.status} ${res.json?.error?.code ?? ''}`);
      assert(res.json.data.total === 12580, `total ${res.json.data.total} !== 12580 paise`);
      assert(res.json.data.notificationQueued === true, 'notification job was not queued (Redis?)');
      invoiceId = res.json.data.id;
      notificationPromise = notification;
      return res.json.data.number;
    });

    await check('worker processed the job: real-time notification received over Socket.IO', async () => {
      assert(notificationPromise, 'no invoice was created');
      const payload = await notificationPromise;
      return payload.message;
    });

    await check('notification stored and listed', async () => {
      const res = await api('GET', '/billing/notifications');
      assert(res.json.data.items.some((n) => n.invoiceId === invoiceId), 'not in the list');
    });

    if (invoiceId) writeFileSync(STATE_FILE, JSON.stringify({ invoiceId }));
  }

  socket?.close();

  await check('refresh rotates the session', async () => {
    const res = await api('POST', '/auth/refresh');
    assert(res.status === 200, `expected 200, got ${res.status}`);
  });

  await check('logout clears the session', async () => {
    const res = await api('POST', '/auth/logout');
    assert(res.status === 200, `expected 200, got ${res.status}`);
    const after = await api('GET', '/auth/me');
    assert(after.status === 401, `expected 401 after logout, got ${after.status}`);
  });
}

try {
  if (CHECK_PERSISTENCE) await persistenceCheck();
  else await fullRun();
} catch (err) {
  failures += 1;
  console.log(`  FAIL  unexpected error - ${err instanceof Error ? err.message : String(err)}`);
}

const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed} passed, ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
