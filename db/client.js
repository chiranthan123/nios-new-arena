import crypto from 'node:crypto';
import { neon, Pool } from '@neondatabase/serverless';

export const SESSION_COOKIE_NAME = 'nios_session';
export const DEFAULT_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

const DEV_FALLBACK_SECRET = 'nios-dev-fallback-secret-change-in-prod';

let cachedPooledSql = null;
let cachedPooledUrl = '';
let cachedUnpooledPool = null;
let cachedUnpooledUrl = '';

export function getEnvConfig() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const configuredSecret = process.env.AUTH_SECRET || '';
  return {
    nodeEnv,
    isProduction: nodeEnv === 'production',
    demoMode: process.env.DEMO_MODE === 'true',
    databaseUrl: process.env.DATABASE_URL || '',
    databaseUrlUnpooled: process.env.DATABASE_URL_UNPOOLED || '',
    authSecret: configuredSecret || (nodeEnv === 'production' ? '' : DEV_FALLBACK_SECRET)
  };
}

export function isDemoModeEnabled() {
  return getEnvConfig().demoMode;
}

export function isDatabaseConfigured() {
  const { databaseUrl, databaseUrlUnpooled } = getEnvConfig();
  return Boolean(databaseUrlUnpooled || databaseUrl);
}

// ----------------------------------------------------------------------------
// Neon Serverless Pooled Runtime Helpers (DATABASE_URL via HTTP)
// ----------------------------------------------------------------------------

export function getPooledSql() {
  const { databaseUrl } = getEnvConfig();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured');
  }
  if (!cachedPooledSql || cachedPooledUrl !== databaseUrl) {
    cachedPooledSql = neon(databaseUrl);
    cachedPooledUrl = databaseUrl;
  }
  return cachedPooledSql;
}

export async function queryPooled(queryText, params = []) {
  const sql = getPooledSql();
  return sql.query(queryText, params);
}

// ----------------------------------------------------------------------------
// Neon Serverless Unpooled Migration & Transaction Helpers (DATABASE_URL_UNPOOLED)
// ----------------------------------------------------------------------------

export function getUnpooledPool() {
  const { databaseUrl, databaseUrlUnpooled } = getEnvConfig();
  const targetUrl = databaseUrlUnpooled || databaseUrl;
  if (!targetUrl) {
    throw new Error('DATABASE_URL_UNPOOLED (or fallback DATABASE_URL) is not configured');
  }
  if (!cachedUnpooledPool || cachedUnpooledUrl !== targetUrl) {
    cachedUnpooledPool = new Pool({ connectionString: targetUrl });
    cachedUnpooledUrl = targetUrl;
  }
  return cachedUnpooledPool;
}

export async function withUnpooledClient(fn) {
  const pool = getUnpooledPool();
  const client = await pool.connect();
  try {
    return await fn(client);
  } finally {
    client.release();
  }
}

/**
 * Sets transaction-local PostgreSQL session variables matching schema.sql:
 * - app_current_role()         -> app.actor_role
 * - app_current_center_id()    -> app.monitoring_center_id
 * - app_current_institute_id() -> app.institute_id
 * - app_current_teacher_id()   -> app.teacher_id
 * - app_current_student_id()   -> app.student_id
 * - fn_log_audit_event()       -> app.actor_role, app.actor_id
 * - app.current_user_id        -> set alongside app.actor_id for forward compatibility
 *
 * All keys are always explicitly set (empty string when absent) so pooled
 * connections cannot retain stale values from prior requests. Missing actorRole
 * defaults to 'anonymous' (never silently escalates to 'service').
 */
export async function applyRlsContext(client, rlsContext = {}) {
  const role =
    rlsContext.actorRole || rlsContext.actor_role || rlsContext.role || 'anonymous';
  const actorId =
    rlsContext.actorId ?? rlsContext.actor_id ?? rlsContext.currentUserId ?? rlsContext.id ?? '';
  const currentUserId =
    rlsContext.currentUserId ?? rlsContext.current_user_id ?? actorId ?? '';
  const centerId =
    rlsContext.monitoringCenterId ?? rlsContext.monitoring_center_id ?? '';
  const instituteId =
    rlsContext.instituteId ?? rlsContext.institute_id ?? '';
  const teacherId =
    rlsContext.teacherId ?? rlsContext.teacher_id ?? '';
  const studentId =
    rlsContext.studentId ?? rlsContext.student_id ?? '';

  const settings = [
    ['app.actor_role', role],
    ['app.actor_id', actorId],
    ['app.current_user_id', currentUserId],
    ['app.monitoring_center_id', centerId],
    ['app.institute_id', instituteId],
    ['app.teacher_id', teacherId],
    ['app.student_id', studentId]
  ];

  for (const [key, value] of settings) {
    const normalized = value === undefined || value === null ? '' : String(value);
    await client.query('SELECT set_config($1, $2, TRUE)', [key, normalized]);
  }
}

export function buildRlsContextFromUser(user) {
  if (!user || typeof user !== 'object') {
    return {
      actorRole: 'anonymous',
      actorId: '',
      currentUserId: '',
      monitoringCenterId: '',
      instituteId: '',
      teacherId: '',
      studentId: ''
    };
  }

  return {
    actorRole: String(user.role || 'anonymous'),
    actorId: String(user.id || user.email || ''),
    currentUserId: String(user.id || user.email || ''),
    monitoringCenterId: user.monitoringCenterId ?? '',
    instituteId: user.instituteId ?? '',
    teacherId: user.teacherId ?? '',
    studentId: user.studentId ?? ''
  };
}

export async function withUnpooledTransaction(fn, rlsContext = null) {
  return withUnpooledClient(async (client) => {
    await client.query('BEGIN');
    try {
      if (rlsContext) {
        await applyRlsContext(client, rlsContext);
      }
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // Ignore rollback failure after original error
      }
      throw err;
    }
  });
}

export async function runSqlScript(sqlText) {
  return withUnpooledClient(async (client) => {
    return client.query(sqlText);
  });
}

// ----------------------------------------------------------------------------
// Password Hashing, Stateless HMAC Auth, Cookies & HTTP JSON Helpers
// ----------------------------------------------------------------------------

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!password || !storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(keyHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function getSigningSecret() {
  const { authSecret } = getEnvConfig();
  if (!authSecret) {
    throw new Error('AUTH_SECRET must be set in production');
  }
  return authSecret;
}

export function signToken(payload, ttlSeconds = DEFAULT_SESSION_TTL_SECONDS) {
  const secret = getSigningSecret();
  const nowSec = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({ ...payload, iat: nowSec, exp: nowSec + ttlSeconds })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  let secret;
  try {
    secret = getSigningSecret();
  } catch {
    return null;
  }

  const [header, body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (decoded && typeof decoded.exp === 'number') {
      const nowSec = Math.floor(Date.now() / 1000);
      if (decoded.exp <= nowSec) {
        return null;
      }
    }
    return decoded;
  } catch {
    return null;
  }
}

export function parseCookies(req) {
  const header = req && req.headers ? req.headers.cookie || '' : '';
  const cookies = {};
  if (!header) return cookies;
  const pairs = header.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

export function isHttpsRequest(req) {
  const proto = req && req.headers ? String(req.headers['x-forwarded-proto'] || '') : '';
  return proto.toLowerCase().includes('https') || Boolean(req && req.socket && req.socket.encrypted);
}

export function buildSessionCookie(token, req, maxAgeSeconds = DEFAULT_SESSION_TTL_SECONDS) {
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`
  ];
  if (getEnvConfig().isProduction || isHttpsRequest(req)) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

export function buildClearSessionCookie(req) {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (getEnvConfig().isProduction || isHttpsRequest(req)) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

export function extractSessionToken(req) {
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  const authHeader = req && req.headers ? req.headers.authorization || '' : '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
}

export function getAuthenticatedUser(req) {
  const token = extractSessionToken(req);
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload || !payload.role) return null;
  return payload;
}

export function mapPgErrorStatus(err) {
  const code = err && err.code ? String(err.code) : '';
  if (code === '22P02' || code === '23502' || code === '23514') return 400;
  if (code === '42501') return 403;
  if (code === '23503') return 400;
  if (code === '23505') return 409;
  return 500;
}

export function sendJson(res, statusCode, data, extraHeaders = null) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (extraHeaders && typeof extraHeaders === 'object') {
    for (const [key, value] of Object.entries(extraHeaders)) {
      res.setHeader(key, value);
    }
  }
  res.end(JSON.stringify(data));
}

export function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === 'object') {
      resolve(req.body);
      return;
    }
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}
