import crypto from 'node:crypto';

export const SESSION_COOKIE_NAME = 'rawabeti_admin_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours
export const MAX_LOGIN_ATTEMPTS = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const LOGIN_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

export function getEnvSessionSecret() {
  const fromEnv = process.env.SESSION_SECRET;
  if (typeof fromEnv === 'string' && fromEnv.trim().length >= 16) {
    return fromEnv.trim();
  }
  return null;
}

function resolveSigningSecret(secretOverride) {
  if (typeof secretOverride === 'string' && secretOverride.trim().length >= 16) {
    return secretOverride.trim();
  }
  return getEnvSessionSecret() || EPHEMERAL_SECRET;
}

export function getEnvAdminPassword() {
  const pw = process.env.ADMIN_PASSWORD;
  if (typeof pw === 'string' && pw.trim().length > 0) {
    return pw.trim();
  }
  return null;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPasswordHash(password, stored) {
  if (!stored || typeof stored.salt !== 'string' || typeof stored.hash !== 'string') {
    return false;
  }
  try {
    const derived = crypto.scryptSync(password, stored.salt, 64);
    const expected = Buffer.from(stored.hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function timingSafeEqualsString(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * @param {string} [secretOverride]
 * @returns {string}
 */
export function createSessionToken(secretOverride) {
  const secret = resolveSigningSecret(secretOverride);
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    role: 'admin',
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

/**
 * @param {string | null} token
 * @param {string} [secretOverride]
 * @returns {boolean}
 */
export function verifySessionToken(token, secretOverride) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return false;
  try {
    const secret = resolveSigningSecret(secretOverride);
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || payload.role !== 'admin') return false;
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= now) return false;
    return true;
  } catch {
    return false;
  }
}

export function getHeader(req, name) {
  const lower = name.toLowerCase();
  if (typeof req?.headers?.get === 'function') {
    return req.headers.get(name) || req.headers.get(lower) || '';
  }
  const headers = req?.headers || {};
  return String(headers[lower] || headers[name] || '');
}

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(value);
      } catch {
        cookies[key] = value;
      }
    }
  }
  return cookies;
}

export function extractBearerToken(authHeader) {
  if (typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

export function extractSessionToken(req) {
  const cookies = parseCookies(getHeader(req, 'cookie'));
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  return extractBearerToken(getHeader(req, 'authorization'));
}

export function isAuthorizedRequest(req, secretOverride) {
  const token = extractSessionToken(req);
  return verifySessionToken(token, secretOverride);
}

export function isSecureRequest(req) {
  const proto = getHeader(req, 'x-forwarded-proto').split(',')[0].trim().toLowerCase();
  if (proto === 'https') return true;
  if (typeof req?.url === 'string' && req.url.startsWith('https://')) return true;
  if (process.env.NETLIFY === 'true' || process.env.CONTEXT === 'production') return true;
  return false;
}

export function buildSessionCookieHeader(token, req) {
  const secure = isSecureRequest(req);
  const encoded = encodeURIComponent(token);
  if (secure) {
    return `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly; SameSite=Lax`;
}

export function buildClearSessionCookieHeader(req) {
  const secure = isSecureRequest(req);
  if (secure) {
    return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`;
}

/**
 * Verifies same-origin or custom header on cookie-authenticated mutations to prevent CSRF.
 * @param {any} req
 * @returns {boolean}
 */
export function isValidCsrfRequest(req) {
  const requestedWith = getHeader(req, 'x-requested-with').toLowerCase();
  if (requestedWith === 'rawabeti-admin') return true;

  const origin = getHeader(req, 'origin');
  const host = (getHeader(req, 'x-forwarded-host') || getHeader(req, 'host'))
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (!origin) {
    // Allow non-browser Bearer clients when no cookie is used
    return Boolean(extractBearerToken(getHeader(req, 'authorization')));
  }
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host.toLowerCase() === host;
  } catch {
    return false;
  }
}

export function getClientKey(req) {
  const forwarded = getHeader(req, 'x-nf-client-connection-ip') || getHeader(req, 'x-forwarded-for');
  const rawIp = forwarded.split(',')[0].trim() || getHeader(req, 'x-real-ip') || 'unknown';
  return crypto.createHash('sha256').update(`rawabeti-rl:${rawIp}`).digest('hex').slice(0, 24);
}

export function evaluateRateLimit(attemptsMap, clientKey, now = Date.now()) {
  const entry = attemptsMap?.[clientKey];
  if (!entry || typeof entry !== 'object') {
    return { blocked: false, retryAfterSeconds: 0, entry: { count: 0, firstAttempt: now, lockedUntil: 0 } };
  }
  if (entry.lockedUntil && entry.lockedUntil > now) {
    return {
      blocked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
      entry,
    };
  }
  if (!entry.firstAttempt || now - entry.firstAttempt > LOGIN_WINDOW_MS) {
    return { blocked: false, retryAfterSeconds: 0, entry: { count: 0, firstAttempt: now, lockedUntil: 0 } };
  }
  return { blocked: false, retryAfterSeconds: 0, entry };
}

export function recordFailedAttempt(attemptsMap, clientKey, now = Date.now()) {
  const nextMap = { ...(attemptsMap || {}) };
  const state = evaluateRateLimit(nextMap, clientKey, now);
  const count = (state.entry.count || 0) + 1;
  const lockedUntil = count >= MAX_LOGIN_ATTEMPTS ? now + LOGIN_LOCKOUT_MS : 0;
  nextMap[clientKey] = {
    count,
    firstAttempt: state.entry.firstAttempt || now,
    lastAttempt: now,
    lockedUntil,
  };
  return {
    attemptsMap: nextMap,
    locked: lockedUntil > 0,
    remaining: Math.max(0, MAX_LOGIN_ATTEMPTS - count),
    retryAfterSeconds: lockedUntil > 0 ? Math.ceil(LOGIN_LOCKOUT_MS / 1000) : 0,
  };
}

export function clearAttempts(attemptsMap, clientKey) {
  const nextMap = { ...(attemptsMap || {}) };
  if (clientKey in nextMap) {
    delete nextMap[clientKey];
  }
  return nextMap;
}
