import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { readFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.js';
import { createAuth } from './auth.js';
import { HttpError } from './errors.js';

const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
const JSON_LIMIT = 16 * 1024;
const STATIC_FILES = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/api.js', ['api.js', 'text/javascript; charset=utf-8']],
  ['/ui.js', ['ui.js', 'text/javascript; charset=utf-8']],
  ['/terrain.svg', ['terrain.svg', 'image/svg+xml']],
  ['/exchanges-ui.js', ['exchanges-ui.js', 'text/javascript; charset=utf-8']],
  ['/map.js', ['map.js', 'text/javascript; charset=utf-8']],
  ['/map-data.js', ['map-data.js', 'text/javascript; charset=utf-8']],
  ['/map-loader.js', ['map-loader.js', 'text/javascript; charset=utf-8']],
  ['/map.css', ['map.css', 'text/css; charset=utf-8']],
  ['/vendor/leaflet/leaflet.js', ['vendor/leaflet/leaflet.js', 'text/javascript; charset=utf-8']],
  ['/vendor/leaflet/leaflet.js.map', ['vendor/leaflet/leaflet.js.map', 'application/json; charset=utf-8']],
  ['/vendor/leaflet/leaflet.css', ['vendor/leaflet/leaflet.css', 'text/css; charset=utf-8']],
  ['/vendor/leaflet/images/layers.png', ['vendor/leaflet/images/layers.png', 'image/png']],
  ['/vendor/leaflet/images/layers-2x.png', ['vendor/leaflet/images/layers-2x.png', 'image/png']],
  ['/vendor/leaflet/images/marker-icon.png', ['vendor/leaflet/images/marker-icon.png', 'image/png']],
  ['/vendor/leaflet/images/marker-icon-2x.png', ['vendor/leaflet/images/marker-icon-2x.png', 'image/png']],
  ['/vendor/leaflet/images/marker-shadow.png', ['vendor/leaflet/images/marker-shadow.png', 'image/png']],
  ['/vendor/leaflet/LICENSE', ['vendor/leaflet/LICENSE', 'text/plain; charset=utf-8']],

]);
const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https://tile.openstreetmap.org; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};

function json(res, status, value, headers = {}) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    ...(status === 204 ? {} : { 'Content-Type': 'application/json; charset=utf-8' }),
    ...headers,
  });
  res.end(status === 204 ? undefined : JSON.stringify(value));
}
const fail = (status, code, message, fields, headers) => new HttpError(status, code, message, fields, headers);
function cookie(token, clear = false) {
  // The HTTP exception is limited to this loopback-only academic demo.
  return `dirtdrop_session=${clear ? '' : token}; Path=/; HttpOnly; SameSite=Lax${clear ? '; Max-Age=0' : ''}`;
}
function sessionToken(req) {
  const values = (req.headers.cookie || '').split(';').map(part => part.trim())
    .filter(part => part.startsWith('dirtdrop_session='))
    .map(part => part.slice('dirtdrop_session='.length));
  return values.length === 1 && /^[A-Za-z0-9_-]{43}$/.test(values[0]) ? values[0] : null;
}
function validCsrf(given, expected) {
  if (typeof given !== 'string' || typeof expected !== 'string') return false;
  const a = Buffer.from(given), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
function parseQuery(params) {
  const result = {};
  for (const [key, value] of params) {
    if (Object.hasOwn(result, key)) throw fail(400, 'invalid_query', 'Use each query parameter only once.');
    Object.defineProperty(result, key, { value, enumerable: true, writable: true, configurable: true });
  }
  return result;
}
function expectEmpty(body) {
  if (Object.keys(body).length) throw fail(400, 'unknown_fields', 'This action does not accept additional fields.');
}
function readJSON(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
    req.resume();
    throw fail(415, 'content_type', 'Content-Type must be application/json.');
  }
  if (Number(req.headers['content-length']) > JSON_LIMIT) {
    req.resume();
    throw fail(413, 'body_too_large', 'Request body must be at most 16 KiB.', undefined, { Connection: 'close' });
  }
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    let length = 0, settled = false;
    const rejectBody = error => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      reject(error);
    };
    req.on('data', chunk => {
      if (settled) return;
      length += chunk.length;
      if (length > JSON_LIMIT) rejectBody(fail(413, 'body_too_large', 'Request body must be at most 16 KiB.', undefined, { Connection: 'close' }));
      else chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (body === null || typeof body !== 'object' || Array.isArray(body)) throw fail(400, 'invalid_body', 'A JSON object is required.');
        settled = true;
        resolveBody(body);
      } catch (error) {
        rejectBody(error instanceof HttpError ? error : fail(400, 'invalid_json', 'The request contains invalid JSON.'));
      }
    });
    req.on('aborted', () => rejectBody(fail(400, 'request_aborted', 'The request was interrupted.')));
    req.on('error', () => rejectBody(fail(400, 'request_failed', 'The request could not be read.')));
  });
}

class RateLimiter {
  constructor(clock) { this.clock = clock; this.buckets = new Map(); }
  consume(key, limit, windowMs) {
    const now = this.clock();
    for (const [name, entry] of this.buckets) if (entry.until <= now) this.buckets.delete(name);
    let entry = this.buckets.get(key);
    if (!entry) {
      if (this.buckets.size >= 10000) throw fail(503, 'capacity', 'Please try again shortly.', undefined, { 'Retry-After': '2' });
      entry = { count: 0, until: now + windowMs };
      this.buckets.set(key, entry);
    }
    if (entry.count >= limit) throw fail(429, 'rate_limited', 'Too many attempts. Please wait before trying again.', undefined, {
      'Retry-After': String(Math.max(1, Math.ceil((entry.until - now) / 1000))),
    });
    entry.count += 1;
  }
}
function configuredOrigin(value) {
  if (value === undefined || value === null) return null;
  let url;
  try { url = new URL(value); } catch { throw new Error('DIRTDROP_ORIGIN must be an HTTP localhost origin.'); }
  if (url.protocol !== 'http:' || url.hostname !== 'localhost' || url.origin !== value || url.username || url.password) {
    throw new Error('DIRTDROP_ORIGIN must look like http://localhost:3000, without a trailing slash.');
  }
  return url;
}

/** Create an isolated server. The injected clock never disables security controls. */
export function createServer(store, { origin, clock = () => Date.now(), logger = () => {} } = {}) {
  const configured = configuredOrigin(origin);
  const auth = createAuth(store, { clock });
  const limiter = new RateLimiter(clock);
  const routes = [
    { name: 'areas', pattern: /^\/api\/areas$/, methods: ['GET'] },
    { name: 'session', pattern: /^\/api\/session$/, methods: ['GET'] },
    { name: 'register', pattern: /^\/api\/auth\/register$/, methods: ['POST'] },
    { name: 'login', pattern: /^\/api\/auth\/login$/, methods: ['POST'] },
    { name: 'logout', pattern: /^\/api\/auth\/logout$/, methods: ['POST'], protected: true },
    { name: 'profile', pattern: /^\/api\/me$/, methods: ['PATCH'], protected: true },
    { name: 'own_listings', pattern: /^\/api\/me\/listings$/, methods: ['GET'], protected: true },
    { name: 'summary', pattern: /^\/api\/me\/summary$/, methods: ['GET'], protected: true },
    { name: 'own_exchanges', pattern: /^\/api\/me\/exchanges$/, methods: ['GET'], protected: true },
    { name: 'matches', pattern: /^\/api\/listings\/([^/]+)\/matches$/, methods: ['GET'], protected: true },
    { name: 'applications', pattern: /^\/api\/listings\/([^/]+)\/applications$/, methods: ['POST'], protected: true },
    { name: 'exchange', pattern: /^\/api\/exchanges\/([^/]+)$/, methods: ['GET'], protected: true },
    { name: 'exchange_contacts', pattern: /^\/api\/exchanges\/([^/]+)\/contacts$/, methods: ['GET'], protected: true },
    { name: 'exchange_accept', pattern: /^\/api\/exchanges\/([^/]+)\/accept$/, methods: ['POST'], protected: true },
    { name: 'exchange_decline', pattern: /^\/api\/exchanges\/([^/]+)\/decline$/, methods: ['POST'], protected: true },
    { name: 'exchange_cancel', pattern: /^\/api\/exchanges\/([^/]+)\/cancel$/, methods: ['POST'], protected: true },
    { name: 'exchange_complete', pattern: /^\/api\/exchanges\/([^/]+)\/complete$/, methods: ['POST'], protected: true },

    { name: 'listings', pattern: /^\/api\/listings$/, methods: ['GET', 'POST'] },
    { name: 'listing', pattern: /^\/api\/listings\/([^/]+)$/, methods: ['GET', 'PATCH'] },
    { name: 'withdraw', pattern: /^\/api\/listings\/([^/]+)\/withdraw$/, methods: ['POST'], protected: true },
  ];
  const server = http.createServer({ maxHeaderSize: 16 * 1024 }, async (req, res) => {
    const started = clock();
    let routeName = 'unknown';
    try {
      const trusted = configured || new URL(`http://localhost:${server.address().port}`);
      const hostCount = req.rawHeaders.filter((_, i) => i % 2 === 0 && req.rawHeaders[i].toLowerCase() === 'host').length;
      if (hostCount !== 1 || req.headers.host !== trusted.host) throw fail(400, 'invalid_host', `Open the application at ${trusted.origin}.`);
      if (!req.url || !req.url.startsWith('/') || req.url.startsWith('//')) throw fail(400, 'invalid_url', 'Invalid request target.');
      if (req.url.length > 2048) throw fail(414, 'url_too_long', 'The request URL is too long.');
      const url = new URL(req.url, trusted);
      const path = url.pathname;
      const token = sessionToken(req);
      if (STATIC_FILES.has(path)) {
        routeName = 'static';
        if (!['GET', 'HEAD'].includes(req.method)) throw fail(405, 'method_not_allowed', 'Method not allowed.', undefined, { Allow: 'GET, HEAD' });
        const [file, type] = STATIC_FILES.get(path);
        const bytes = await readFile(resolve(PUBLIC_DIR, file));
        res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': type, 'Content-Length': bytes.length, ...(file === 'index.html' ? { 'Referrer-Policy': 'origin' } : {}) });
        res.end(req.method === 'HEAD' ? undefined : bytes);
        return;
      }
      const route = routes.find(candidate => candidate.pattern.test(path));
      if (!route) throw fail(404, 'not_found', 'This page or endpoint is unavailable.');
      routeName = route.name;
      if (!route.methods.includes(req.method)) throw fail(405, 'method_not_allowed', 'Method not allowed.', undefined, { Allow: route.methods.join(', ') });
      const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
      if (unsafe && (req.headers.origin !== trusted.origin || req.headers['sec-fetch-site'] === 'cross-site')) {
        throw fail(403, 'invalid_origin', 'This action must come from the DirtDrop application.');
      }
      if (unsafe && ['login', 'register'].includes(route.name) && req.headers['x-dirtdrop-request'] !== '1') {
        throw fail(403, 'invalid_request_header', 'Please submit this action from DirtDrop.');
      }
      const needsSession = route.protected || (unsafe && ['listings', 'listing'].includes(route.name));
      let current = auth.resolveSession(token, { touch: false });
      if (needsSession && !current) throw fail(401, 'authentication_required', 'Sign in to continue.');
      if (unsafe && needsSession && !validCsrf(req.headers['x-csrf-token'], current.csrf_token)) {
        throw fail(403, 'invalid_csrf', 'Your security token is missing or out of date. Refresh and try again.');
      }
      const body = unsafe ? await readJSON(req) : null;
      const ip = req.socket.remoteAddress || 'local';
      if (['register', 'login'].includes(route.name)) {
        limiter.consume(`auth:${ip}`, 60, 15 * 60 * 1000);
        if (route.name === 'register') limiter.consume(`register:${ip}`, 5, 15 * 60 * 1000);
        else {
          const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 254) : '';
          limiter.consume(`login:${ip}:${email}`, 10, 15 * 60 * 1000);
        }
      } else if (unsafe && current) limiter.consume(`mutation:${current.user.id}`, 120, 60 * 1000);
      if (current) {
        // A slow body must not keep using a session that expired while arriving.
        current = auth.resolveSession(token, { touch: true });
        if (needsSession && !current) throw fail(401, 'authentication_required', 'Your session expired. Sign in again.');
      }
      const id = route.pattern.exec(path)?.[1];
      const filters = parseQuery(url.searchParams);
      switch (route.name) {
        case 'areas': return json(res, 200, store.listAreas());
        case 'session': return json(res, 200, { user: current?.user || null, csrf_token: current?.csrf_token || null });
        case 'register': return json(res, 201, await auth.register(body));
        case 'login': {
          const session = await auth.login(body, { token });
          return json(res, 200, { user: session.user, csrf_token: session.csrf_token }, { 'Set-Cookie': cookie(session.token) });
        }
        case 'logout':
          expectEmpty(body);
          auth.logout(token);
          return json(res, 204, undefined, { 'Set-Cookie': cookie('', true) });
        case 'profile': return json(res, 200, store.updateProfile(current.user.id, body));
        case 'own_listings': return json(res, 200, store.listMyListings(current.user.id, filters));
        case 'summary': return json(res, 200, store.summary(current.user.id));
        case 'own_exchanges': return json(res, 200, store.listExchanges(current.user.id, filters));
        case 'matches': return json(res, 200, store.listMatches(id, current.user.id, filters));
        case 'applications': return json(res, 201, store.applyToListing(id, current.user.id, body));
        case 'exchange': return json(res, 200, store.getExchange(id, current.user.id));
        case 'exchange_contacts': return json(res, 200, store.getExchangeContacts(id, current.user.id));
        case 'exchange_accept': return json(res, 200, store.acceptExchange(id, current.user.id, body));
        case 'exchange_decline': return json(res, 200, store.declineExchange(id, current.user.id, body));
        case 'exchange_cancel': return json(res, 200, store.cancelExchange(id, current.user.id, body));
        case 'exchange_complete': return json(res, 200, store.completeExchange(id, current.user.id, body));

        case 'listings':
          return req.method === 'GET' ? json(res, 200, store.listListings(filters)) : json(res, 201, store.createListing(current.user.id, body));
        case 'listing':
          return req.method === 'GET' ? json(res, 200, store.getListing(id, current?.user.id || null)) : json(res, 200, store.updateListing(id, current.user.id, body));
        case 'withdraw': return json(res, 200, store.withdrawListing(id, current.user.id, body));
        default: throw fail(404, 'not_found', 'Not found.');
      }
    } catch (error) {
      if (res.headersSent || res.destroyed) return;
      const known = error instanceof HttpError;
      const sqliteCode = Number.isInteger(error.errcode) ? error.errcode & 0xff : null;
      const busy = !known && ([5, 6].includes(sqliteCode) || /SQLITE_BUSY|SQLITE_LOCKED|database (?:is )?locked/i.test(String(error.code || '') + ' ' + String(error.message || '')));
      json(res, known ? error.status : busy ? 503 : 500, { error: {
        code: known ? error.code : busy ? 'database_busy' : 'internal_error',
        message: known ? error.message : busy ? 'The database is busy. Please try again.' : 'An unexpected error occurred. Please try again.',
        ...(known && error.fields && Object.keys(error.fields).length ? { fields: error.fields } : {}),
      } }, { ...(known ? error.headers : busy ? { 'Retry-After': '1' } : {}) });
    } finally {
      // No request bodies, emails, cookies, tokens, raw URLs or user IDs are logged.
      logger({ route: routeName, status: res.statusCode, duration_ms: Math.max(0, clock() - started) });
    }
  });
  server.requestTimeout = 10000;
  server.headersTimeout = 5000;
  server.keepAliveTimeout = 5000;
  server.maxHeadersCount = 80;
  server.maxRequestsPerSocket = 100;
  return server;
}

async function main() {
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer from 1 to 65535.');
  const origin = process.env.DIRTDROP_ORIGIN || `http://localhost:${port}`;
  const trusted = configuredOrigin(origin);
  if (Number(trusted.port || 80) !== port) throw new Error('DIRTDROP_ORIGIN must use the same port as PORT.');
  const filename = resolve(process.env.DIRTDROP_DB || 'data/dirtdrop-v2.sqlite');
  await mkdir(dirname(filename), { recursive: true });
  const store = createStore(filename);
  const server = createServer(store, { origin });
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use. Choose another PORT.` : 'The local server could not start.');
    store.close();
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`DirtDrop running at ${origin}`);
    console.log('Local academic demo. Create an account, or run npm run seed for fictional examples.');
  });
  let closing = false;
  const shutdown = () => {
    if (closing) return;
    closing = true;
    server.close(() => { store.close(); });
    server.closeIdleConnections();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
