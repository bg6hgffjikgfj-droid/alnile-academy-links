import {
  buildSessionCookieHeader,
  clearAttempts,
  createSessionToken,
  evaluateRateLimit,
  getClientKey,
  getEnvAdminPassword,
  getEnvSessionSecret,
  hashPassword,
  isAuthorizedRequest,
  isValidCsrfRequest,
  recordFailedAttempt,
  timingSafeEqualsString,
  verifyPasswordHash,
} from '../lib/auth.mjs';
import {
  getOrCreateSessionSecretFromBlobs,
  jsonResponse,
  readAdminAuthFromBlobs,
  readLoginAttemptsFromBlobs,
  writeAdminAuthToBlobs,
  writeLoginAttemptsToBlobs,
} from '../lib/storage.mjs';

async function resolveSessionSecret() {
  return getEnvSessionSecret() || (await getOrCreateSessionSecretFromBlobs());
}

export default async function handler(req) {
  try {
    if (req.method === 'GET') {
      const envPassword = getEnvAdminPassword();
      const storedAuth = envPassword ? null : await readAdminAuthFromBlobs();
      const secret = await resolveSessionSecret();
      const authenticated = isAuthorizedRequest(req, secret);
      return jsonResponse({
        authenticated,
        requiresSetup: !envPassword && !storedAuth,
        authMode: envPassword ? 'env' : storedAuth ? 'stored' : 'setup',
      });
    }

    if (req.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    if (!isValidCsrfRequest(req)) {
      return jsonResponse({ error: 'طلب غير موثوق المصدر.' }, 403);
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: 'بيانات الطلب غير صالحة.' }, 400);
    }

    const action = body?.action === 'setup' ? 'setup' : 'login';
    const password = typeof body?.password === 'string' ? body.password.trim() : '';
    if (!password) {
      return jsonResponse({ error: 'يرجى إدخال كلمة المرور.' }, 400);
    }

    const envPassword = getEnvAdminPassword();
    const clientKey = getClientKey(req);
    const attemptsMap = await readLoginAttemptsFromBlobs();
    const rateState = evaluateRateLimit(attemptsMap, clientKey);

    if (rateState.blocked) {
      const mins = Math.max(1, Math.ceil(rateState.retryAfterSeconds / 60));
      return jsonResponse(
        {
          error: `تم إيقاف المحاولات مؤقتاً بسبب تكرار الخطأ. حاول بعد ${mins} دقيقة.`,
          retryAfterSeconds: rateState.retryAfterSeconds,
        },
        429,
        { 'Retry-After': String(rateState.retryAfterSeconds) }
      );
    }

    if (action === 'setup') {
      if (envPassword) {
        return jsonResponse(
          { error: 'كلمة المرور الإدارية مضبوطة مسبقاً عبر متغيرات البيئة.' },
          403
        );
      }
      const existing = await readAdminAuthFromBlobs();
      if (existing) {
        return jsonResponse({ error: 'تم إعداد كلمة المرور الإدارية مسبقاً.' }, 403);
      }
      if (password.length < 8) {
        return jsonResponse({ error: 'يجب أن لا تقل كلمة المرور عن 8 أحرف.' }, 400);
      }
      const hashed = hashPassword(password);
      await writeAdminAuthToBlobs({ ...hashed, createdAt: new Date().toISOString() });
      await writeLoginAttemptsToBlobs(clearAttempts(attemptsMap, clientKey));
      const secret = await resolveSessionSecret();
      const token = createSessionToken(secret);
      return jsonResponse(
        { ok: true, authenticated: true, authMode: 'stored' },
        200,
        { 'Set-Cookie': buildSessionCookieHeader(token, req) }
      );
    }

    // Login flow with server-side rate limiting
    let isValid = false;
    if (envPassword) {
      isValid = timingSafeEqualsString(password, envPassword);
    } else {
      const stored = await readAdminAuthFromBlobs();
      if (!stored) {
        return jsonResponse(
          { error: 'لم يتم إعداد كلمة المرور بعد. استخدم نموذج الإعداد لأول مرة.' },
          403
        );
      }
      isValid = verifyPasswordHash(password, stored);
    }

    if (!isValid) {
      const recorded = recordFailedAttempt(attemptsMap, clientKey);
      await writeLoginAttemptsToBlobs(recorded.attemptsMap);
      if (recorded.locked) {
        return jsonResponse(
          {
            error: 'تجاوزت الحد المسموح للمحاولات. تم الحظر مؤقتاً لمدة 15 دقيقة.',
            retryAfterSeconds: recorded.retryAfterSeconds,
          },
          429,
          { 'Retry-After': String(recorded.retryAfterSeconds) }
        );
      }
      return jsonResponse(
        {
          error: `كلمة المرور غير صحيحة. المحاولات المتبقية: ${recorded.remaining}.`,
          remainingAttempts: recorded.remaining,
        },
        401
      );
    }

    await writeLoginAttemptsToBlobs(clearAttempts(attemptsMap, clientKey));
    const secret = await resolveSessionSecret();
    const token = createSessionToken(secret);
    return jsonResponse(
      { ok: true, authenticated: true, authMode: envPassword ? 'env' : 'stored' },
      200,
      { 'Set-Cookie': buildSessionCookieHeader(token, req) }
    );
  } catch (err) {
    console.error('/api/admin-login error:', err);
    return jsonResponse({ error: 'تعذر إتمام تسجيل الدخول حالياً.' }, 500);
  }
}

export const config = {
  path: '/api/admin-login',
};
