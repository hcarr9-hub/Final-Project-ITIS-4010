import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError } from './errors.js';
import { publicUser } from './store.js';
import * as validate from './validation.js';

const derive = promisify(scrypt);
const PARAMETERS = Object.freeze({ N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 });
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const ABSOLUTE_TIMEOUT_MS = 8 * 60 * 60 * 1000;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
let hashing = 0;
// A missing/corrupt account still incurs the configured KDF cost. Login separately
// requires a real user, so a dummy comparison can never authorize an account.
const dummyRecord = { version: 1, algorithm: 'scrypt', N: PARAMETERS.N, r: PARAMETERS.r, p: PARAMETERS.p, salt: randomBytes(16).toString('hex'), hash: randomBytes(64).toString('hex') };

async function boundedHash(password, salt) {
  if (hashing >= 2) throw new HttpError(503, 'AUTH_BUSY', 'Authentication is busy. Please try again shortly.', undefined, { 'Retry-After': '2' });
  hashing += 1;
  try { return await derive(password, salt, 64, PARAMETERS); }
  finally { hashing -= 1; }
}

function parseRecord(input) {
  try {
    const record = typeof input === 'string' ? JSON.parse(input) : input;
    if (!record || typeof record !== 'object' || Array.isArray(record)
      || record.version !== 1 || record.algorithm !== 'scrypt'
      || record.N !== PARAMETERS.N || record.r !== PARAMETERS.r || record.p !== PARAMETERS.p
      || typeof record.salt !== 'string' || !/^[a-f0-9]{32}$/.test(record.salt)
      || typeof record.hash !== 'string' || !/^[a-f0-9]{128}$/.test(record.hash)) return null;
    return record;
  } catch { return null; }
}

export async function hashPassword(input) {
  const password = validate.password(input);
  const salt = randomBytes(16);
  const key = await boundedHash(password, salt);
  return JSON.stringify({ version: 1, algorithm: 'scrypt', N: PARAMETERS.N, r: PARAMETERS.r, p: PARAMETERS.p, salt: salt.toString('hex'), hash: key.toString('hex') });
}

export async function verifyPassword(input, savedRecord) {
  const password = validate.password(input);
  const parsed = parseRecord(savedRecord);
  const record = parsed ?? dummyRecord;
  const computed = await boundedHash(password, Buffer.from(record.salt, 'hex'));
  const equal = timingSafeEqual(computed, Buffer.from(record.hash, 'hex'));
  return Boolean(parsed) && equal;
}

function tokenHash(token) {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return null;
  return createHash('sha256').update(token).digest('hex');
}

export function createAuth(store, { clock = () => Date.now() } = {}) {
  const db = store.db;
  function logout(token) {
    const hash = tokenHash(token);
    if (hash) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash);
  }
  return {
    async register(input) {
      const value = validate.registration(input);
      const password_record = await hashPassword(value.password);
      return publicUser(store.createUser({ email: value.email, display_name: value.display_name, password_record }));
    },
    async login(input, { token: oldToken = null } = {}) {
      const value = validate.credentials(input);
      const user = store.findUserByEmail(value.email.toLowerCase());
      const verified = await verifyPassword(value.password, user?.password_record ?? dummyRecord);
      if (!user || !verified) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
      const now = clock();
      const iso = new Date(now).toISOString();
      const token = randomBytes(32).toString('base64url');
      const csrf_token = randomBytes(32).toString('base64url');
      db.exec('BEGIN IMMEDIATE');
      try {
        logout(oldToken);
        db.prepare('DELETE FROM sessions WHERE expires_at <= ? OR last_seen_at <= ?').run(iso, new Date(now - IDLE_TIMEOUT_MS).toISOString());
        db.prepare('INSERT INTO sessions(token_hash,user_id,csrf_token,created_at,last_seen_at,expires_at) VALUES (?,?,?,?,?,?)').run(tokenHash(token), user.id, csrf_token, iso, iso, new Date(now + ABSOLUTE_TIMEOUT_MS).toISOString());
        db.exec('COMMIT');
      } catch (error) { if (db.isTransaction) db.exec('ROLLBACK'); throw error; }
      return { user: publicUser(user), token, csrf_token };
    },
    resolveSession(token, { touch = true } = {}) {
      const hash = tokenHash(token);
      if (!hash) return null;
      const record = db.prepare('SELECT * FROM sessions WHERE token_hash=?').get(hash);
      if (!record) return null;
      const now = clock();
      const last = Date.parse(record.last_seen_at);
      const expiry = Date.parse(record.expires_at);
      const created = Date.parse(record.created_at);
      if (![last,expiry,created].every(Number.isFinite) || now >= expiry || now - last >= IDLE_TIMEOUT_MS || now - created >= ABSOLUTE_TIMEOUT_MS || now < created || now < last) {
        logout(token); return null;
      }
      const user = store.getUser(record.user_id);
      if (!user) { logout(token); return null; }
      if (touch) db.prepare('UPDATE sessions SET last_seen_at=? WHERE token_hash=?').run(new Date(now).toISOString(), hash);
      return { user: publicUser(user), csrf_token: record.csrf_token, token_hash: hash };
    },
    logout
  };
}
