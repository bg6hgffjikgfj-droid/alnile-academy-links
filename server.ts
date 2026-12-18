import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  clearAttempts,
  createSessionToken,
  evaluateRateLimit,
  getClientKey,
  getEnvAdminPassword,
  hashPassword,
  isAuthorizedRequest,
  isValidCsrfRequest,
  recordFailedAttempt,
  timingSafeEqualsString,
  verifyPasswordHash,
} from './netlify/lib/auth.mjs';
import {
  DEFAULT_CATEGORIES,
  isDummyExampleUrl,
  sanitizeSeedId,
  sortByOrder,
  validateAndNormalizeApp,
  validateAndNormalizeCategory,
  validateAndNormalizeSocial,
} from './netlify/lib/storage.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// In-memory preview store mirroring Netlify Blobs (rawabeti-data).
// On Netlify production, netlify/functions/* persists permanently via @netlify/blobs.
interface PreviewCatalog {
  categories: Record<string, unknown>[];
  apps: Record<string, unknown>[];
  socials: Record<string, unknown>[] | null;
  updatedAt: string;
}

let previewCatalog: PreviewCatalog | null = null;
let previewAdminAuth: { salt: string; hash: string; createdAt: string } | null = null;
let previewAttempts: Record<string, unknown> = {};

function getWorkingCatalog(): PreviewCatalog {
  if (previewCatalog) return previewCatalog;
  return {
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    apps: [],
    socials: null,
    updatedAt: new Date().toISOString(),
  };
}

function savePreviewCatalog(next: {
  categories: Record<string, unknown>[];
  apps: Record<string, unknown>[];
  socials: Record<string, unknown>[] | null;
}): PreviewCatalog {
  previewCatalog = {
    categories: sortByOrder(next.categories).map((c, idx) => ({ ...c, order: idx })),
    apps: sortByOrder(next.apps).map((a, idx) => ({ ...a, order: idx })),
    socials: Array.isArray(next.socials)
      ? sortByOrder(next.socials).map((s, idx) => ({ ...s, order: idx }))
      : null,
    updatedAt: new Date().toISOString(),
  };
  return previewCatalog;
}

function setNoCache(res: express.Response) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(express.json({ limit: '512kb' }));

  // Basic security headers matching netlify.toml
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Serve standalone Arabic RTL admin panel on /admin and /admin/
  app.get(['/admin', '/admin/'], (_req, res) => {
    setNoCache(res);
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    const filePath = isProd
      ? path.resolve(__dirname, 'dist', 'admin.html')
      : path.resolve(__dirname, 'public', 'admin.html');
    if (fs.existsSync(filePath)) {
      return res.sendFile(filePath);
    }
    return res.status(404).send('admin.html not found');
  });

  // Public API: GET /api/public-links (published categories, apps, socials)
  app.get('/api/public-links', (_req, res) => {
    setNoCache(res);
    if (!previewCatalog) {
      return res.json({
        source: 'seed',
        initialized: false,
        categories: DEFAULT_CATEGORIES,
        apps: null,
        socials: null,
        updatedAt: null,
      });
    }
    return res.json({
      source: 'preview-store',
      initialized: true,
      categories: previewCatalog.categories,
      apps: previewCatalog.apps.filter((item) => item.status !== 'hidden'),
      socials: Array.isArray(previewCatalog.socials)
        ? previewCatalog.socials.filter((item) => item.status !== 'hidden')
        : null,
      updatedAt: previewCatalog.updatedAt,
    });
  });

  // Legacy alias: GET /api/apps
  app.get('/api/apps', (_req, res) => {
    setNoCache(res);
    if (!previewCatalog) {
      return res.json({ source: 'seed', apps: null });
    }
    return res.json({
      source: 'preview-store',
      apps: previewCatalog.apps.filter((item) => item.status !== 'hidden'),
      updatedAt: previewCatalog.updatedAt,
    });
  });

  // Admin Login API: GET/POST /api/admin-login
  app.get('/api/admin-login', (req, res) => {
    setNoCache(res);
    const envPassword = getEnvAdminPassword();
    return res.json({
      authenticated: isAuthorizedRequest(req),
      requiresSetup: !envPassword && !previewAdminAuth,
      authMode: envPassword ? 'env' : previewAdminAuth ? 'stored' : 'setup',
    });
  });

  app.post('/api/admin-login', (req, res) => {
    setNoCache(res);
    if (!isValidCsrfRequest(req)) {
      return res.status(403).json({ error: 'طلب غير موثوق المصدر.' });
    }

    const action = req.body?.action === 'setup' ? 'setup' : 'login';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password) {
      return res.status(400).json({ error: 'يرجى إدخال كلمة المرور.' });
    }

    const envPassword = getEnvAdminPassword();
    const clientKey = getClientKey(req);
    const rateState = evaluateRateLimit(previewAttempts, clientKey);

    if (rateState.blocked) {
      const mins = Math.max(1, Math.ceil(rateState.retryAfterSeconds / 60));
      res.setHeader('Retry-After', String(rateState.retryAfterSeconds));
      return res.status(429).json({
        error: `تم إيقاف المحاولات مؤقتاً بسبب تكرار الخطأ. حاول بعد ${mins} دقيقة.`,
        retryAfterSeconds: rateState.retryAfterSeconds,
      });
    }

    if (action === 'setup') {
      if (envPassword) {
        return res.status(403).json({
          error: 'كلمة المرور الإدارية مضبوطة مسبقاً عبر متغيرات البيئة.',
        });
      }
      if (previewAdminAuth) {
        return res.status(403).json({ error: 'تم إعداد كلمة المرور الإدارية مسبقاً.' });
      }
      if (password.length < 8) {
        return res.status(400).json({ error: 'يجب أن لا تقل كلمة المرور عن 8 أحرف.' });
      }
      const hashed = hashPassword(password);
      previewAdminAuth = { ...hashed, createdAt: new Date().toISOString() };
      previewAttempts = clearAttempts(previewAttempts, clientKey);
      const token = createSessionToken();
      res.setHeader('Set-Cookie', buildSessionCookieHeader(token, req));
      return res.json({ ok: true, authenticated: true, authMode: 'stored' });
    }

    let isValid = false;
    if (envPassword) {
      isValid = timingSafeEqualsString(password, envPassword);
    } else if (!previewAdminAuth) {
      return res.status(403).json({
        error: 'لم يتم إعداد كلمة المرور بعد. استخدم نموذج الإعداد لأول مرة.',
      });
    } else {
      isValid = verifyPasswordHash(password, previewAdminAuth);
    }

    if (!isValid) {
      const recorded = recordFailedAttempt(previewAttempts, clientKey);
      previewAttempts = recorded.attemptsMap;
      if (recorded.locked) {
        res.setHeader('Retry-After', String(recorded.retryAfterSeconds));
        return res.status(429).json({
          error: 'تجاوزت الحد المسموح للمحاولات. تم الحظر مؤقتاً لمدة 15 دقيقة.',
          retryAfterSeconds: recorded.retryAfterSeconds,
        });
      }
      return res.status(401).json({
        error: `كلمة المرور غير صحيحة. المحاولات المتبقية: ${recorded.remaining}.`,
        remainingAttempts: recorded.remaining,
      });
    }

    previewAttempts = clearAttempts(previewAttempts, clientKey);
    const token = createSessionToken();
    res.setHeader('Set-Cookie', buildSessionCookieHeader(token, req));
    return res.json({ ok: true, authenticated: true, authMode: envPassword ? 'env' : 'stored' });
  });

  // Admin Logout API: POST /api/admin-logout
  app.post('/api/admin-logout', (req, res) => {
    setNoCache(res);
    if (!isValidCsrfRequest(req)) {
      return res.status(403).json({ error: 'طلب غير موثوق المصدر.' });
    }
    res.setHeader('Set-Cookie', buildClearSessionCookieHeader(req));
    return res.json({ ok: true, authenticated: false });
  });

  // Protected Admin Manage Links API: /api/admin-manage-links
  app.all('/api/admin-manage-links', (req, res) => {
    setNoCache(res);
    if (!isAuthorizedRequest(req)) {
      return res.status(401).json({ error: 'غير مصرح — يرجى تسجيل الدخول أولاً.' });
    }

    if (req.method === 'GET') {
      return res.json({
        initialized: previewCatalog !== null,
        categories: previewCatalog?.categories || DEFAULT_CATEGORIES,
        apps: previewCatalog?.apps || [],
        socials: previewCatalog?.socials ?? null,
        updatedAt: previewCatalog?.updatedAt || null,
      });
    }

    if (!isValidCsrfRequest(req)) {
      return res.status(403).json({ error: 'طلب غير موثوق المصدر.' });
    }

    const body = req.body || {};
    const catalog = getWorkingCatalog();
    const entity = body.entity || 'app';

    if (req.method === 'POST' && body.action === 'seed') {
      if (
        previewCatalog &&
        (previewCatalog.apps.length > 0 || (previewCatalog.socials && previewCatalog.socials.length > 0))
      ) {
        return res.json({ initialized: true, ...previewCatalog });
      }

      const rawCats =
        Array.isArray(body.categories) && body.categories.length > 0
          ? body.categories
          : DEFAULT_CATEGORIES;
      const cats: Record<string, unknown>[] = [];
      const seenCatIds = new Set<string>();
      for (let i = 0; i < rawCats.length; i++) {
        const result = validateAndNormalizeCategory(rawCats[i], null, i, seenCatIds);
        if (result.category) {
          const safeId = sanitizeSeedId(rawCats[i]?.id, String(result.category.id));
          const finalId = seenCatIds.has(safeId) ? String(result.category.id) : safeId;
          seenCatIds.add(finalId);
          cats.push({ ...result.category, id: finalId });
        }
      }
      const finalCats = cats.length > 0 ? cats : DEFAULT_CATEGORIES;

      const rawApps = Array.isArray(body.apps) ? body.apps : [];
      const apps: Record<string, unknown>[] = [];
      const seenAppIds = new Set<string>();
      for (let i = 0; i < rawApps.length; i++) {
        if (isDummyExampleUrl(rawApps[i]?.url) || isDummyExampleUrl(rawApps[i]?.displayUrl)) {
          continue;
        }
        const result = validateAndNormalizeApp(rawApps[i], null, i, finalCats);
        if (result.app) {
          let safeId = sanitizeSeedId(rawApps[i]?.id, String(result.app.id));
          if (seenAppIds.has(safeId)) safeId = String(result.app.id);
          seenAppIds.add(safeId);
          apps.push({ ...result.app, id: safeId });
        }
      }

      const rawSocials = Array.isArray(body.socials) ? body.socials : [];
      const socials: Record<string, unknown>[] = [];
      const seenSocialIds = new Set<string>();
      for (let i = 0; i < rawSocials.length; i++) {
        if (isDummyExampleUrl(rawSocials[i]?.url) || isDummyExampleUrl(rawSocials[i]?.handle)) {
          continue;
        }
        const result = validateAndNormalizeSocial(rawSocials[i], null, i);
        if (result.social) {
          let safeId = sanitizeSeedId(rawSocials[i]?.id, String(result.social.id));
          if (seenSocialIds.has(safeId)) safeId = String(result.social.id);
          seenSocialIds.add(safeId);
          socials.push({ ...result.social, id: safeId });
        }
      }

      const saved = savePreviewCatalog({
        categories: finalCats,
        apps,
        socials: socials.length > 0 ? socials : null,
      });
      return res.status(201).json({ initialized: true, ...saved });
    }

    if (entity === 'category') {
      if (req.method === 'POST') {
        const taken = new Set(catalog.categories.map((c) => String(c.id)));
        const result = validateAndNormalizeCategory(
          body.category ?? body,
          null,
          catalog.categories.length,
          taken
        );
        if (result.error) return res.status(400).json({ error: result.error });
        const saved = savePreviewCatalog({
          ...catalog,
          categories: [...catalog.categories, result.category!],
        });
        return res.status(201).json({ category: result.category, initialized: true, ...saved });
      }

      if (req.method === 'PUT') {
        if (body.action === 'reorder' && Array.isArray(body.orderedIds)) {
          const map = new Map(catalog.categories.map((c) => [String(c.id), c]));
          const reordered: Record<string, unknown>[] = [];
          for (const id of body.orderedIds) {
            if (typeof id === 'string' && map.has(id)) {
              reordered.push(map.get(id)!);
              map.delete(id);
            }
          }
          for (const leftover of map.values()) reordered.push(leftover);
          const saved = savePreviewCatalog({
            ...catalog,
            categories: reordered.map((c, idx) => ({ ...c, order: idx })),
          });
          return res.json({ initialized: true, ...saved });
        }

        const incoming = body.category ?? body;
        const targetId = typeof incoming?.id === 'string' ? incoming.id : '';
        const existing = catalog.categories.find((c) => c.id === targetId);
        if (!existing) return res.status(404).json({ error: 'القسم غير موجود.' });
        const result = validateAndNormalizeCategory(
          { ...existing, ...incoming, id: existing.id },
          existing,
          typeof existing.order === 'number' ? existing.order : 0
        );
        if (result.error) return res.status(400).json({ error: result.error });
        const saved = savePreviewCatalog({
          ...catalog,
          categories: catalog.categories.map((c) =>
            c.id === existing.id ? result.category! : c
          ),
        });
        return res.json({ category: result.category, initialized: true, ...saved });
      }

      if (req.method === 'DELETE') {
        const targetId = typeof body.id === 'string' ? body.id : '';
        const existing = catalog.categories.find((c) => c.id === targetId);
        if (!existing) return res.status(404).json({ error: 'القسم غير موجود.' });
        if (existing.kind === 'social' || existing.id === 'social') {
          return res.status(400).json({ error: 'لا يمكن حذف قسم الروابط الشخصية والتواصل.' });
        }
        const remainingAppCats = catalog.categories.filter(
          (c) => c.id !== targetId && c.kind !== 'social' && c.id !== 'social'
        );
        if (remainingAppCats.length === 0) {
          return res.status(400).json({ error: 'يجب الإبقاء على قسم واحد للتطبيقات على الأقل.' });
        }
        const hasApps = catalog.apps.some((a) => a.category === targetId);
        const reassignTo = remainingAppCats[0].id;
        if (hasApps && body.confirmReassign !== true) {
          return res.status(409).json({
            error: 'يحتوي هذا القسم على تطبيقات. انقلها أولاً أو أكّد النقل التلقائي.',
            requiresReassign: true,
          });
        }
        const nextApps = hasApps
          ? catalog.apps.map((a) => {
              if (a.category !== targetId) return a;
              const targetMeta = remainingAppCats[0];
              return {
                ...a,
                category: reassignTo,
                categoryLabel: targetMeta.title,
                accent: targetMeta.accent,
              };
            })
          : catalog.apps;
        const saved = savePreviewCatalog({
          ...catalog,
          categories: catalog.categories.filter((c) => c.id !== targetId),
          apps: nextApps,
        });
        return res.json({ initialized: true, ...saved });
      }
      return res.status(405).json({ error: 'Method not allowed' });
    }

    if (entity === 'social') {
      const currentSocials = Array.isArray(catalog.socials) ? catalog.socials : [];
      if (req.method === 'POST') {
        const result = validateAndNormalizeSocial(
          body.social ?? body,
          null,
          currentSocials.length
        );
        if (result.error) return res.status(400).json({ error: result.error });
        const saved = savePreviewCatalog({
          ...catalog,
          socials: [...currentSocials, result.social!],
        });
        return res.status(201).json({ social: result.social, initialized: true, ...saved });
      }

      if (req.method === 'PUT') {
        if (body.action === 'reorder' && Array.isArray(body.orderedIds)) {
          const map = new Map(currentSocials.map((s) => [String(s.id), s]));
          const reordered: Record<string, unknown>[] = [];
          for (const id of body.orderedIds) {
            if (typeof id === 'string' && map.has(id)) {
              reordered.push(map.get(id)!);
              map.delete(id);
            }
          }
          for (const leftover of map.values()) reordered.push(leftover);
          const saved = savePreviewCatalog({
            ...catalog,
            socials: reordered.map((s, idx) => ({ ...s, order: idx })),
          });
          return res.json({ initialized: true, ...saved });
        }

        const incoming = body.social ?? body;
        const targetId = typeof incoming?.id === 'string' ? incoming.id : '';
        const existing = currentSocials.find((s) => s.id === targetId);
        if (!existing) return res.status(404).json({ error: 'الرابط غير موجود.' });
        const result = validateAndNormalizeSocial(
          { ...existing, ...incoming, id: existing.id },
          existing,
          typeof existing.order === 'number' ? existing.order : 0
        );
        if (result.error) return res.status(400).json({ error: result.error });
        const saved = savePreviewCatalog({
          ...catalog,
          socials: currentSocials.map((s) =>
            s.id === existing.id ? result.social! : s
          ),
        });
        return res.json({ social: result.social, initialized: true, ...saved });
      }

      if (req.method === 'DELETE') {
        const targetId = typeof body.id === 'string' ? body.id : '';
        const nextSocials = currentSocials.filter((s) => s.id !== targetId);
        if (nextSocials.length === currentSocials.length) {
          return res.status(404).json({ error: 'الرابط غير موجود.' });
        }
        const saved = savePreviewCatalog({ ...catalog, socials: nextSocials });
        return res.json({ initialized: true, ...saved });
      }
      return res.status(405).json({ error: 'Method not allowed' });
    }

    // Apps CRUD
    if (req.method === 'POST') {
      const result = validateAndNormalizeApp(
        body.app ?? body,
        null,
        catalog.apps.length,
        catalog.categories
      );
      if (result.error) return res.status(400).json({ error: result.error });
      const saved = savePreviewCatalog({
        ...catalog,
        apps: [...catalog.apps, result.app!],
      });
      return res.status(201).json({ app: result.app, initialized: true, ...saved });
    }

    if (req.method === 'PUT') {
      if (body.action === 'reorder' && Array.isArray(body.orderedIds)) {
        const map = new Map(catalog.apps.map((a) => [String(a.id), a]));
        const reordered: Record<string, unknown>[] = [];
        for (const id of body.orderedIds) {
          if (typeof id === 'string' && map.has(id)) {
            reordered.push(map.get(id)!);
            map.delete(id);
          }
        }
        for (const leftover of map.values()) reordered.push(leftover);
        const saved = savePreviewCatalog({
          ...catalog,
          apps: reordered.map((a, idx) => ({ ...a, order: idx })),
        });
        return res.json({ initialized: true, ...saved });
      }

      const incoming = body.app ?? body;
      const targetId = typeof incoming?.id === 'string' ? incoming.id : '';
      const existing = catalog.apps.find((a) => a.id === targetId);
      if (!existing) return res.status(404).json({ error: 'التطبيق غير موجود.' });
      const result = validateAndNormalizeApp(
        { ...existing, ...incoming, id: existing.id },
        existing,
        typeof existing.order === 'number' ? existing.order : 0,
        catalog.categories
      );
      if (result.error) return res.status(400).json({ error: result.error });
      const saved = savePreviewCatalog({
        ...catalog,
        apps: catalog.apps.map((a) => (a.id === existing.id ? result.app! : a)),
      });
      return res.json({ app: result.app, initialized: true, ...saved });
    }

    if (req.method === 'DELETE') {
      const targetId = typeof body.id === 'string' ? body.id : '';
      if (!targetId) return res.status(400).json({ error: 'معرّف التطبيق مطلوب للحذف.' });
      const nextApps = catalog.apps.filter((a) => a.id !== targetId);
      if (nextApps.length === catalog.apps.length) {
        return res.status(404).json({ error: 'التطبيق غير موجود.' });
      }
      const saved = savePreviewCatalog({ ...catalog, apps: nextApps });
      return res.json({ initialized: true, ...saved });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rawabeti server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
