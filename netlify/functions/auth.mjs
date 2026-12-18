import {
  createSessionToken,
  getEnvAdminPassword,
  getEnvSessionSecret,
  hashPassword,
  isAuthorizedRequest,
  timingSafeEqualsString,
  verifyPasswordHash,
} from './_lib/auth.mjs';
import {
  getOrCreateSessionSecretFromBlobs,
  jsonResponse,
  readAdminAuthFromBlobs,
  writeAdminAuthToBlobs,
} from './_lib/store.mjs';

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

    let body;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: 'بيانات الطلب غير صالحة.' }, 400);
    }

    const action = body?.action;

    if (action === 'logout') {
      return jsonResponse({ ok: true });
    }

    const password = typeof body?.password === 'string' ? body.password : '';
    if (!password) {
      return jsonResponse({ error: 'يرجى إدخال كلمة المرور.' }, 400);
    }

    const envPassword = getEnvAdminPassword();

    if (action === 'setup') {
      if (envPassword) {
        return jsonResponse({ error: 'كلمة المرور مضبوطة مسبقاً عبر إعدادات البيئة.' }, 403);
      }
      const existing = await readAdminAuthFromBlobs();
      if (existing) {
        return jsonResponse({ error: 'تم إعداد كلمة المرور الإدارية مسبقاً.' }, 403);
      }
      if (password.trim().length < 8) {
        return jsonResponse({ error: 'يجب أن لا تقل كلمة المرور عن 8 أحرف.' }, 400);
      }
      const hashed = hashPassword(password.trim());
      await writeAdminAuthToBlobs({ ...hashed, createdAt: new Date().toISOString() });
      const secret = await resolveSessionSecret();
      return jsonResponse({ ok: true, token: createSessionToken(secret) });
    }

    if (action === 'login') {
      const secret = await resolveSessionSecret();
      if (envPassword) {
        if (!timingSafeEqualsString(password.trim(), envPassword)) {
          return jsonResponse({ error: 'كلمة المرور غير صحيحة.' }, 401);
        }
        return jsonResponse({ ok: true, token: createSessionToken(secret) });
      }

      const stored = await readAdminAuthFromBlobs();
      if (!stored) {
        return jsonResponse(
          { error: 'لم يتم إعداد كلمة المرور الإدارية بعد. استخدم نموذج الإعداد الأول.' },
          403
        );
      }
      if (!verifyPasswordHash(password.trim(), stored)) {
        return jsonResponse({ error: 'كلمة المرور غير صحيحة.' }, 401);
      }
      return jsonResponse({ ok: true, token: createSessionToken(secret) });
    }

    return jsonResponse({ error: 'إجراء غير مدعوم.' }, 400);
  } catch (err) {
    console.error('/api/auth error:', err);
    return jsonResponse({ error: 'حدث خطأ في خادم المصادقة.' }, 500);
  }
}

export const config = {
  path: '/api/auth',
};
