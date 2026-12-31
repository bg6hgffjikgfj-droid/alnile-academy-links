export const SESSION_COOKIE_NAME = 'rawabeti_admin_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours
export const MAX_LOGIN_ATTEMPTS = 25;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const LOGIN_LOCKOUT_MS = 2 * 60 * 1000; // 2 minutes
export const PBKDF2_ITERATIONS = 100000;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface StoredPasswordHash {
  algo: 'pbkdf2-sha256';
  iterations: number;
  salt: string;
  hash: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AttemptEntry {
  count: number;
  firstAttempt: number;
  lastAttempt?: number;
  lockedUntil: number;
}

export type AttemptsMap = Record<string, AttemptEntry>;

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function hexToBytes(hex: string): Uint8Array | null {
  if (typeof hex !== 'string' || hex.length === 0 || hex.length % 2 !== 0) return null;
  if (!/^[0-9a-f]+$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function generateRandomHex(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function utf8ToBase64Url(str: string): string {
  return bytesToBase64Url(encoder.encode(str));
}

function base64UrlToUtf8(b64: string): string {
  return decoder.decode(base64UrlToBytes(b64));
}

export function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function timingSafeEqualsString(a: string, b: string): Promise<boolean> {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const [digestA, digestB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);
  return constantTimeEqualBytes(new Uint8Array(digestA), new Uint8Array(digestB));
}

async function derivePbkdf2Bits(password: string, saltHex: string, iterations: number): Promise<Uint8Array> {
  const saltBytes = hexToBytes(saltHex);
  if (!saltBytes) throw new Error('Invalid salt');
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<StoredPasswordHash> {
  const salt = generateRandomHex(16);
  const derived = await derivePbkdf2Bits(password, salt, PBKDF2_ITERATIONS);
  return {
    algo: 'pbkdf2-sha256',
    iterations: PBKDF2_ITERATIONS,
    salt,
    hash: bytesToHex(derived),
  };
}

export async function verifyPasswordHash(
  password: string,
  stored: Partial<StoredPasswordHash> | null | undefined
): Promise<boolean> {
  if (!stored || typeof stored.salt !== 'string' || typeof stored.hash !== 'string') {
    return false;
  }
  const iterations =
    typeof stored.iterations === 'number' &&
    stored.iterations >= 10000 &&
    stored.iterations <= 100000
      ? stored.iterations
      : PBKDF2_ITERATIONS;
  try {
    const expected = hexToBytes(stored.hash);
    if (!expected) return false;
    const derived = await derivePbkdf2Bits(password, stored.salt, iterations);
    return constantTimeEqualBytes(derived, expected);
  } catch {
    return false;
  }
}

async function hmacSha256Sign(secret: string, message: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return new Uint8Array(sig);
}

export async function createSessionToken(secret: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    role: 'admin',
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
    jti: generateRandomHex(12),
  };
  const encoded = utf8ToBase64Url(JSON.stringify(payload));
  const signatureBytes = await hmacSha256Sign(secret, encoded);
  return `${encoded}.${bytesToBase64Url(signatureBytes)}`;
}

export async function verifySessionToken(token: string | null, secret: string): Promise<boolean> {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return false;
  try {
    const expectedBytes = await hmacSha256Sign(secret, encoded);
    const providedBytes = base64UrlToBytes(providedSig);
    if (!constantTimeEqualBytes(providedBytes, expectedBytes)) return false;

    const payload = JSON.parse(base64UrlToUtf8(encoded));
    if (!payload || payload.role !== 'admin') return false;
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= now) return false;
    return true;
  } catch {
    return false;
  }
}

export function getHeader(req: any, name: string): string {
  const lower = name.toLowerCase();
  if (typeof req?.headers?.get === 'function') {
    return req.headers.get(name) || req.headers.get(lower) || '';
  }
  const headers = req?.headers || {};
  const raw = headers[lower] ?? headers[name];
  if (Array.isArray(raw)) return raw[0] || '';
  return typeof raw === 'string' ? raw : '';
}

export function parseCookies(cookieHeader: string): Record<string, string> {
  const cookies: Record<string, string> = {};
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

export function extractBearerToken(authHeader: string): string | null {
  if (typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

export function extractSessionToken(req: any): string | null {
  const cookies = parseCookies(getHeader(req, 'cookie'));
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  return extractBearerToken(getHeader(req, 'authorization'));
}

export async function isAuthorizedRequest(req: any, secret: string): Promise<boolean> {
  const token = extractSessionToken(req);
  return verifySessionToken(token, secret);
}

export function isSecureRequest(req: any, isProd = false): boolean {
  const proto = getHeader(req, 'x-forwarded-proto').split(',')[0].trim().toLowerCase();
  if (proto === 'https') return true;
  if (typeof req?.url === 'string' && req.url.startsWith('https://')) return true;
  if (isProd) return true;
  return false;
}

export function buildSessionCookieHeader(token: string, req: any, isProd = false): string {
  const secure = isSecureRequest(req, isProd);
  const encoded = encodeURIComponent(token);
  if (secure) {
    return `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly; SameSite=Lax`;
}

export function buildClearSessionCookieHeader(req: any, isProd = false): string {
  const secure = isSecureRequest(req, isProd);
  if (secure) {
    return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`;
}

export function isValidCsrfRequest(req: any): boolean {
  const requestedWith = getHeader(req, 'x-requested-with').toLowerCase();
  if (requestedWith === 'rawabeti-admin') return true;

  const origin = getHeader(req, 'origin');
  const host = (getHeader(req, 'x-forwarded-host') || getHeader(req, 'host'))
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (!origin) {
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

export async function getClientKey(req: any): Promise<string> {
  const cfIp = getHeader(req, 'cf-connecting-ip');
  const forwarded = getHeader(req, 'x-forwarded-for');
  const rawIp =
    cfIp.trim() || forwarded.split(',')[0].trim() || getHeader(req, 'x-real-ip') || 'unknown';
  const digest = await crypto.subtle.digest(
    'SHA-256',
    encoder.encode(`rawabeti-rl:${rawIp}`)
  );
  return bytesToHex(new Uint8Array(digest)).slice(0, 24);
}

export function evaluateRateLimit(
  attemptsMap: AttemptsMap | null | undefined,
  clientKey: string,
  now = Date.now()
): { blocked: boolean; retryAfterSeconds: number; entry: AttemptEntry } {
  const entry = attemptsMap?.[clientKey];
  if (!entry || typeof entry !== 'object') {
    return {
      blocked: false,
      retryAfterSeconds: 0,
      entry: { count: 0, firstAttempt: now, lockedUntil: 0 },
    };
  }
  if (entry.lockedUntil && entry.lockedUntil > now) {
    return {
      blocked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
      entry,
    };
  }
  if (!entry.firstAttempt || now - entry.firstAttempt > LOGIN_WINDOW_MS) {
    return {
      blocked: false,
      retryAfterSeconds: 0,
      entry: { count: 0, firstAttempt: now, lockedUntil: 0 },
    };
  }
  return { blocked: false, retryAfterSeconds: 0, entry };
}

export function recordFailedAttempt(
  attemptsMap: AttemptsMap | null | undefined,
  clientKey: string,
  now = Date.now()
): {
  attemptsMap: AttemptsMap;
  locked: boolean;
  remaining: number;
  retryAfterSeconds: number;
} {
  const nextMap: AttemptsMap = { ...(attemptsMap || {}) };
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

export function clearAttempts(attemptsMap: AttemptsMap | null | undefined, clientKey: string): AttemptsMap {
  const nextMap: AttemptsMap = { ...(attemptsMap || {}) };
  if (clientKey in nextMap) {
    delete nextMap[clientKey];
  }
  return nextMap;
}

export function pruneAttemptsMap(attemptsMap: AttemptsMap | null | undefined, now = Date.now()): AttemptsMap {
  const cutoff = now - 60 * 60 * 1000;
  const pruned: AttemptsMap = {};
  for (const [k, v] of Object.entries(attemptsMap || {})) {
    if (v && typeof v === 'object') {
      const last = Number(v.lockedUntil || v.lastAttempt || 0);
      if (last > cutoff) pruned[k] = v;
    }
  }
  return pruned;
}
