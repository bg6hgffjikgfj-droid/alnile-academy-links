import { getEnvSessionSecret, isAuthorizedRequest } from './_lib/auth.mjs';
import {
  getOrCreateSessionSecretFromBlobs,
  jsonResponse,
  readAppsFromBlobs,
  sanitizeSeedId,
  sortApps,
  validateAndNormalizeApp,
  writeAppsToBlobs,
} from './_lib/store.mjs';

export default async function handler(req) {
  try {
    const secret = getEnvSessionSecret() || (await getOrCreateSessionSecretFromBlobs());
    if (!isAuthorizedRequest(req, secret)) {
      return jsonResponse({ error: 'غير مصرح — يرجى تسجيل الدخول.' }, 401);
    }

    if (req.method === 'GET') {
      const stored = await readAppsFromBlobs();
      return jsonResponse({
        initialized: stored !== null,
        apps: stored || [],
      });
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: 'بيانات الطلب غير صالحة.' }, 400);
    }

    // Seed initial apps into Blobs once when admin saves for the first time
    if (req.method === 'POST' && body?.action === 'seed') {
      const existing = await readAppsFromBlobs();
      if (existing && existing.length > 0) {
        return jsonResponse({ apps: existing });
      }
      const rawSeed = Array.isArray(body?.apps) ? body.apps : [];
      const sanitized = [];
      const seenIds = new Set();
      for (let i = 0; i < rawSeed.length; i++) {
        const res = validateAndNormalizeApp(rawSeed[i], null, i);
        if (res.app) {
          let safeId = sanitizeSeedId(rawSeed[i]?.id, res.app.id);
          if (seenIds.has(safeId)) safeId = res.app.id;
          seenIds.add(safeId);
          sanitized.push({ ...res.app, id: safeId });
        }
      }
      const saved = await writeAppsToBlobs(sanitized);
      return jsonResponse({ apps: saved }, 201);
    }

    // Create new app
    if (req.method === 'POST') {
      const current = (await readAppsFromBlobs()) || [];
      const result = validateAndNormalizeApp(body?.app ?? body, null, current.length);
      if (result.error) {
        return jsonResponse({ error: result.error }, 400);
      }
      const next = [...current, result.app];
      const saved = await writeAppsToBlobs(next);
      return jsonResponse({ app: result.app, apps: saved }, 201);
    }

    // Update existing app OR reorder list
    if (req.method === 'PUT') {
      const current = (await readAppsFromBlobs()) || [];

      if (body?.action === 'reorder' && Array.isArray(body?.orderedIds)) {
        const idMap = new Map(current.map((item) => [item.id, item]));
        const reordered = [];
        for (const id of body.orderedIds) {
          if (typeof id === 'string' && idMap.has(id)) {
            reordered.push(idMap.get(id));
            idMap.delete(id);
          }
        }
        // Keep any remaining apps not included in orderedIds
        for (const leftover of idMap.values()) {
          reordered.push(leftover);
        }
        const saved = await writeAppsToBlobs(
          reordered.map((item, idx) => ({ ...item, order: idx }))
        );
        return jsonResponse({ apps: saved });
      }

      const incoming = body?.app ?? body;
      const targetId = typeof incoming?.id === 'string' ? incoming.id : '';
      const existing = current.find((item) => item.id === targetId);
      if (!existing) {
        return jsonResponse({ error: 'التطبيق غير موجود.' }, 404);
      }

      const merged = { ...existing, ...incoming, id: existing.id };
      const result = validateAndNormalizeApp(merged, existing, existing.order ?? 0);
      if (result.error) {
        return jsonResponse({ error: result.error }, 400);
      }

      const next = sortApps(
        current.map((item) => (item.id === existing.id ? result.app : item))
      );
      const saved = await writeAppsToBlobs(next);
      return jsonResponse({ app: result.app, apps: saved });
    }

    // Delete app
    if (req.method === 'DELETE') {
      const targetId = typeof body?.id === 'string' ? body.id : '';
      if (!targetId) {
        return jsonResponse({ error: 'معرّف التطبيق مطلوب للحذف.' }, 400);
      }
      const current = (await readAppsFromBlobs()) || [];
      const next = current.filter((item) => item.id !== targetId);
      if (next.length === current.length) {
        return jsonResponse({ error: 'التطبيق غير موجود.' }, 404);
      }
      const saved = await writeAppsToBlobs(next);
      return jsonResponse({ apps: saved });
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch (err) {
    console.error('/api/admin-apps error:', err);
    return jsonResponse({ error: 'حدث خطأ أثناء حفظ البيانات.' }, 500);
  }
}

export const config = {
  path: '/api/admin-apps',
};
