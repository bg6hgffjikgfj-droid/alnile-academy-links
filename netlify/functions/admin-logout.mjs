import { buildClearSessionCookieHeader, isValidCsrfRequest } from '../lib/auth.mjs';
import { jsonResponse } from '../lib/storage.mjs';

export default async function handler(req) {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  if (!isValidCsrfRequest(req)) {
    return jsonResponse({ error: 'طلب غير موثوق المصدر.' }, 403);
  }
  return jsonResponse(
    { ok: true, authenticated: false },
    200,
    { 'Set-Cookie': buildClearSessionCookieHeader(req) }
  );
}

export const config = {
  path: '/api/admin-logout',
};
