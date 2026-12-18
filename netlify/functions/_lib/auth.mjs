import crypto from 'node:crypto';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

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

export function extractBearerToken(authHeader) {
  if (typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

/**
 * @param {any} req
 * @param {string} [secretOverride]
 * @returns {boolean}
 */
export function isAuthorizedRequest(req, secretOverride) {
  const header =
    typeof req?.headers?.get === 'function'
      ? req.headers.get('authorization')
      : req?.headers?.authorization;
  const token = extractBearerToken(header);
  return verifySessionToken(token, secretOverride);
}
