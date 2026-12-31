import {
  AttemptsMap,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  clearAttempts,
  createSessionToken,
  evaluateRateLimit,
  generateRandomHex,
  getClientKey,
  hashPassword,
  isAuthorizedRequest,
  isValidCsrfRequest,
  pruneAttemptsMap,
  recordFailedAttempt,
  StoredPasswordHash,
  timingSafeEqualsString,
  verifyPasswordHash,
} from './auth.ts';
import {
  AppRecord,
  ArticleRecord,
  CatalogData,
  CategoryRecord,
  cleanText,
  DEFAULT_APPS,
  DEFAULT_CATEGORIES,
  isDummyExampleUrl,
  normalizeStoredCatalog,
  reindexCategories,
  reindexItems,
  sanitizeSeedId,
  SocialRecord,
  sortArticlesNewestFirst,
  sortByOrder,
  validateAndNormalizeApp,
  validateAndNormalizeArticle,
  validateAndNormalizeCategory,
  validateAndNormalizeSocial,
} from './catalog.ts';
import {
  generateRobotsTxt,
  generateSitemapXml,
  injectArticleMetaTags,
  injectArticlesListMetaTags,
  injectNotFoundArticleMetaTags,
  resolveBaseUrl,
} from './seo.ts';

export const KV_KEYS = {
  CATALOG: 'catalog-v2',
  LEGACY_APPS: 'apps-catalog-v1',
  ADMIN_AUTH: 'admin-auth-v1',
  SESSION_SECRET: 'admin-session-secret-v1',
  LOGIN_ATTEMPTS: 'login-attempts-v1',
} as const;

export interface StorageBackend {
  getJson<T = unknown>(key: string): Promise<T | null>;
  putJson(key: string, value: unknown): Promise<void>;
  getEnv(name: string): string | null;
  isProduction?(): boolean;
}

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      ...extraHeaders,
    },
  });
}

function getEnvPassword(store: StorageBackend): string | null {
  const pw = store.getEnv('ADMIN_PASSWORD');
  return typeof pw === 'string' && pw.trim().length > 0 ? pw.trim() : null;
}

async function resolveSessionSecret(store: StorageBackend): Promise<string> {
  const fromEnv = store.getEnv('SESSION_SECRET');
  if (typeof fromEnv === 'string' && fromEnv.trim().length >= 16) {
    return fromEnv.trim();
  }
  const existing = await store.getJson<{ secret?: string }>(KV_KEYS.SESSION_SECRET);
  if (existing && typeof existing.secret === 'string' && existing.secret.length >= 32) {
    return existing.secret;
  }
  const secret = generateRandomHex(32);
  await store.putJson(KV_KEYS.SESSION_SECRET, {
    secret,
    createdAt: new Date().toISOString(),
  });
  return secret;
}

function cloneDefaultApps(): AppRecord[] {
  return DEFAULT_APPS.map((a) => ({
    ...a,
    highlights: [...a.highlights],
  }));
}

function buildDefaultCatalog(): CatalogData {
  return {
    initialized: false,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    apps: cloneDefaultApps(),
    socials: null,
    articles: [],
    updatedAt: null,
  };
}

async function readCatalog(store: StorageBackend): Promise<CatalogData | null> {
  const data = await store.getJson<Record<string, any>>(KV_KEYS.CATALOG);
  if (data) return normalizeStoredCatalog(data, null);
  const legacyApps = await store.getJson<Record<string, any>[]>(KV_KEYS.LEGACY_APPS);
  if (Array.isArray(legacyApps)) return normalizeStoredCatalog(null, legacyApps);
  return null;
}

async function saveCatalog(
  store: StorageBackend,
  next: {
    categories?: CategoryRecord[];
    apps?: AppRecord[];
    socials?: SocialRecord[] | null;
    articles?: ArticleRecord[];
  }
): Promise<CatalogData> {
  const normalized: CatalogData = {
    initialized: true,
    categories: reindexCategories(
      Array.isArray(next.categories) && next.categories.length > 0
        ? next.categories
        : DEFAULT_CATEGORIES.map((c) => ({ ...c }))
    ),
    apps: reindexItems(Array.isArray(next.apps) ? next.apps : []),
    socials: Array.isArray(next.socials) ? reindexItems(next.socials) : null,
    articles: sortArticlesNewestFirst(Array.isArray(next.articles) ? next.articles : []),
    updatedAt: new Date().toISOString(),
  };
  await Promise.all([
    store.putJson(KV_KEYS.CATALOG, normalized),
    store.putJson(KV_KEYS.LEGACY_APPS, normalized.apps),
  ]);
  return normalized;
}

async function readJsonBody(req: Request): Promise<Record<string, any> | null> {
  try {
    const parsed = await req.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, any>) : {};
  } catch {
    return null;
  }
}

export async function handlePublicLinks(req: Request, store: StorageBackend): Promise<Response> {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  try {
    const catalog = await readCatalog(store);
    if (!catalog) {
      return jsonResponse({
        source: 'seed',
        initialized: false,
        categories: DEFAULT_CATEGORIES,
        apps: cloneDefaultApps(),
        socials: [],
        articles: [],
        updatedAt: null,
      });
    }
    return jsonResponse({
      source: 'blobs',
      initialized: true,
      categories: catalog.categories || DEFAULT_CATEGORIES,
      apps: (catalog.apps || []).filter((item) => item && item.status !== 'hidden'),
      socials: Array.isArray(catalog.socials)
        ? catalog.socials.filter((item) => item && item.status !== 'hidden')
        : null,
      articles: sortArticlesNewestFirst(
        (catalog.articles || []).filter((item) => item && item.status !== 'hidden')
      ),
      updatedAt: catalog.updatedAt || null,
    });
  } catch (err) {
    console.error('GET /api/public-links error:', err);
    return jsonResponse({ error: 'تعذر جلب البيانات الحية حالياً.' }, 500);
  }
}

export async function handleLegacyApps(req: Request, store: StorageBackend): Promise<Response> {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  try {
    const catalog = await readCatalog(store);
    if (!catalog) {
      return jsonResponse({ source: 'seed', apps: cloneDefaultApps() });
    }
    return jsonResponse({
      source: 'blobs',
      apps: (catalog.apps || []).filter((item) => item && item.status !== 'hidden'),
      updatedAt: catalog.updatedAt || null,
    });
  } catch (err) {
    console.error('GET /api/apps error:', err);
    return jsonResponse({ error: 'تعذر جلب البيانات الحية حالياً.' }, 500);
  }
}

export async function handleAdminLogin(req: Request, store: StorageBackend): Promise<Response> {
  const isProd = Boolean(store.isProduction?.());
  try {
    if (req.method === 'GET') {
      const envPassword = getEnvPassword(store);
      const storedAuth = envPassword
        ? null
        : await store.getJson<StoredPasswordHash>(KV_KEYS.ADMIN_AUTH);
      const secret = await resolveSessionSecret(store);
      const authenticated = await isAuthorizedRequest(req, secret);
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

    const body = await readJsonBody(req);
    if (!body) {
      return jsonResponse({ error: 'بيانات الطلب غير صالحة.' }, 400);
    }

    const action =
      body.action === 'setup'
        ? 'setup'
        : body.action === 'change-password'
          ? 'change-password'
          : 'login';

    const envPassword = getEnvPassword(store);
    const clientKey = await getClientKey(req);
    const attemptsMap = (await store.getJson<AttemptsMap>(KV_KEYS.LOGIN_ATTEMPTS)) || {};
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

    if (action === 'change-password') {
      const secret = await resolveSessionSecret(store);
      if (!(await isAuthorizedRequest(req, secret))) {
        return jsonResponse({ error: 'غير مصرح — يرجى تسجيل الدخول أولاً.' }, 401);
      }
      if (envPassword) {
        return jsonResponse(
          {
            error:
              'كلمة المرور الإدارية مضبوطة عبر متغيرات البيئة (ADMIN_PASSWORD). عدّلها من إعدادات Netlify.',
          },
          403
        );
      }

      const currentPassword =
        typeof body.currentPassword === 'string'
          ? body.currentPassword.trim()
          : typeof body.oldPassword === 'string'
            ? body.oldPassword.trim()
            : '';
      const newPassword =
        typeof body.newPassword === 'string'
          ? body.newPassword.trim()
          : typeof body.password === 'string'
            ? body.password.trim()
            : '';

      if (!currentPassword) {
        return jsonResponse({ error: 'يرجى إدخال كلمة المرور الحالية.' }, 400);
      }
      if (!newPassword || newPassword.length < 8) {
        return jsonResponse({ error: 'يجب أن لا تقل كلمة المرور الجديدة عن 8 أحرف.' }, 400);
      }

      const stored = await store.getJson<StoredPasswordHash>(KV_KEYS.ADMIN_AUTH);
      if (!stored) {
        return jsonResponse(
          { error: 'لم يتم إعداد كلمة المرور بعد. استخدم نموذج الإعداد لأول مرة.' },
          403
        );
      }

      const validCurrent = await verifyPasswordHash(currentPassword, stored);
      if (!validCurrent) {
        const recorded = recordFailedAttempt(attemptsMap, clientKey);
        await store.putJson(KV_KEYS.LOGIN_ATTEMPTS, pruneAttemptsMap(recorded.attemptsMap));
        if (recorded.locked) {
          return jsonResponse(
            {
              error: 'تجاوزت الحد المسموح للمحاولات. تم الحظر مؤقتاً لمدة دقيقتين.',
              retryAfterSeconds: recorded.retryAfterSeconds,
            },
            429,
            { 'Retry-After': String(recorded.retryAfterSeconds) }
          );
        }
        return jsonResponse(
          {
            error: `كلمة المرور الحالية غير صحيحة. المحاولات المتبقية: ${recorded.remaining}.`,
            remainingAttempts: recorded.remaining,
          },
          401
        );
      }

      const hashed = await hashPassword(newPassword);
      const now = new Date().toISOString();
      await Promise.all([
        store.putJson(KV_KEYS.ADMIN_AUTH, {
          ...hashed,
          createdAt: stored.createdAt || now,
          updatedAt: now,
        }),
        store.putJson(KV_KEYS.LOGIN_ATTEMPTS, pruneAttemptsMap(clearAttempts(attemptsMap, clientKey))),
      ]);

      const nextToken = await createSessionToken(secret);
      return jsonResponse(
        {
          ok: true,
          authenticated: true,
          authMode: 'stored',
          message: 'تم تغيير كلمة المرور بنجاح.',
        },
        200,
        { 'Set-Cookie': buildSessionCookieHeader(nextToken, req, isProd) }
      );
    }

    const password = typeof body.password === 'string' ? body.password.trim() : '';
    if (!password) {
      return jsonResponse({ error: 'يرجى إدخال كلمة المرور.' }, 400);
    }

    if (action === 'setup') {
      if (envPassword) {
        return jsonResponse(
          { error: 'كلمة المرور الإدارية مضبوطة مسبقاً عبر متغيرات البيئة.' },
          403
        );
      }
      const existing = await store.getJson<StoredPasswordHash>(KV_KEYS.ADMIN_AUTH);
      if (existing) {
        return jsonResponse({ error: 'تم إعداد كلمة المرور الإدارية مسبقاً.' }, 403);
      }
      if (password.length < 8) {
        return jsonResponse({ error: 'يجب أن لا تقل كلمة المرور عن 8 أحرف.' }, 400);
      }
      const hashed = await hashPassword(password);
      await Promise.all([
        store.putJson(KV_KEYS.ADMIN_AUTH, { ...hashed, createdAt: new Date().toISOString() }),
        store.putJson(KV_KEYS.LOGIN_ATTEMPTS, pruneAttemptsMap(clearAttempts(attemptsMap, clientKey))),
      ]);
      const secret = await resolveSessionSecret(store);
      const token = await createSessionToken(secret);
      return jsonResponse(
        { ok: true, authenticated: true, authMode: 'stored' },
        200,
        { 'Set-Cookie': buildSessionCookieHeader(token, req, isProd) }
      );
    }

    let isValid = false;
    if (envPassword) {
      isValid = await timingSafeEqualsString(password, envPassword);
    } else {
      const stored = await store.getJson<StoredPasswordHash>(KV_KEYS.ADMIN_AUTH);
      if (!stored) {
        return jsonResponse(
          { error: 'لم يتم إعداد كلمة المرور بعد. استخدم نموذج الإعداد لأول مرة.' },
          403
        );
      }
      isValid = await verifyPasswordHash(password, stored);
    }

    if (!isValid) {
      const recorded = recordFailedAttempt(attemptsMap, clientKey);
      await store.putJson(KV_KEYS.LOGIN_ATTEMPTS, pruneAttemptsMap(recorded.attemptsMap));
      if (recorded.locked) {
        return jsonResponse(
          {
            error: 'تجاوزت الحد المسموح للمحاولات. تم الحظر مؤقتاً لمدة دقيقتين.',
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

    await store.putJson(
      KV_KEYS.LOGIN_ATTEMPTS,
      pruneAttemptsMap(clearAttempts(attemptsMap, clientKey))
    );
    const secret = await resolveSessionSecret(store);
    const token = await createSessionToken(secret);
    return jsonResponse(
      { ok: true, authenticated: true, authMode: envPassword ? 'env' : 'stored' },
      200,
      { 'Set-Cookie': buildSessionCookieHeader(token, req, isProd) }
    );
  } catch (err) {
    console.error('/api/admin-login error:', err);
    return jsonResponse({ error: 'تعذر إتمام تسجيل الدخول حالياً.' }, 500);
  }
}

export async function handleAdminChangePassword(req: Request, store: StorageBackend): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  const body = await readJsonBody(req);
  if (!body) {
    return jsonResponse({ error: 'بيانات الطلب غير صالحة.' }, 400);
  }
  const proxied = new Request(req.url, {
    method: 'POST',
    headers: req.headers,
    body: JSON.stringify({ ...body, action: 'change-password' }),
  });
  return handleAdminLogin(proxied, store);
}

export async function handleAdminLogout(req: Request, store: StorageBackend): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  if (!isValidCsrfRequest(req)) {
    return jsonResponse({ error: 'طلب غير موثوق المصدر.' }, 403);
  }
  const isProd = Boolean(store.isProduction?.());
  return jsonResponse(
    { ok: true, authenticated: false },
    200,
    { 'Set-Cookie': buildClearSessionCookieHeader(req, isProd) }
  );
}

export async function handleAdminManageLinks(req: Request, store: StorageBackend): Promise<Response> {
  try {
    const secret = await resolveSessionSecret(store);
    if (!(await isAuthorizedRequest(req, secret))) {
      return jsonResponse({ error: 'غير مصرح — يرجى تسجيل الدخول أولاً.' }, 401);
    }

    if (req.method === 'GET') {
      const catalog = await readCatalog(store);
      return jsonResponse({
        initialized: catalog !== null,
        categories: catalog?.categories || DEFAULT_CATEGORIES,
        apps: catalog?.apps || cloneDefaultApps(),
        socials: catalog?.socials ?? null,
        articles: sortArticlesNewestFirst(catalog?.articles || []),
        updatedAt: catalog?.updatedAt || null,
      });
    }

    if (!isValidCsrfRequest(req)) {
      return jsonResponse({ error: 'طلب غير موثوق المصدر.' }, 403);
    }

    const body = await readJsonBody(req);
    if (!body) {
      return jsonResponse({ error: 'بيانات الطلب غير صالحة.' }, 400);
    }

    const existingCatalog = await readCatalog(store);
    const catalog: CatalogData = existingCatalog || buildDefaultCatalog();

    const entity = body.entity || 'app';

    if (req.method === 'POST' && body.action === 'seed') {
      if (
        existingCatalog &&
        (existingCatalog.apps.length > 0 ||
          (existingCatalog.socials && existingCatalog.socials.length > 0))
      ) {
        return jsonResponse({
          initialized: true,
          categories: existingCatalog.categories,
          apps: existingCatalog.apps,
          socials: existingCatalog.socials,
          articles: existingCatalog.articles,
          updatedAt: existingCatalog.updatedAt,
        });
      }

      const rawCats =
        Array.isArray(body.categories) && body.categories.length > 0
          ? body.categories
          : DEFAULT_CATEGORIES;
      const cats: CategoryRecord[] = [];
      const seenCatIds = new Set<string>();
      for (let i = 0; i < rawCats.length; i++) {
        const res = validateAndNormalizeCategory(rawCats[i], null, i, seenCatIds);
        if (res.category) {
          const safeId = sanitizeSeedId(rawCats[i]?.id, res.category.id);
          const finalId = seenCatIds.has(safeId) ? res.category.id : safeId;
          seenCatIds.add(finalId);
          cats.push({ ...res.category, id: finalId });
        }
      }
      const finalCats = cats.length > 0 ? cats : DEFAULT_CATEGORIES.map((c) => ({ ...c }));

      const rawApps = Array.isArray(body.apps) ? body.apps : [];
      const apps: AppRecord[] = [];
      const seenAppIds = new Set<string>();
      for (let i = 0; i < rawApps.length; i++) {
        if (isDummyExampleUrl(rawApps[i]?.url) || isDummyExampleUrl(rawApps[i]?.displayUrl)) {
          continue;
        }
        const res = validateAndNormalizeApp(rawApps[i], null, i, finalCats);
        if (res.app) {
          let safeId = sanitizeSeedId(rawApps[i]?.id, res.app.id);
          if (seenAppIds.has(safeId)) safeId = res.app.id;
          seenAppIds.add(safeId);
          apps.push({ ...res.app, id: safeId });
        }
      }

      const rawSocials = Array.isArray(body.socials) ? body.socials : [];
      const socials: SocialRecord[] = [];
      const seenSocialIds = new Set<string>();
      for (let i = 0; i < rawSocials.length; i++) {
        if (isDummyExampleUrl(rawSocials[i]?.url) || isDummyExampleUrl(rawSocials[i]?.handle)) {
          continue;
        }
        const res = validateAndNormalizeSocial(rawSocials[i], null, i);
        if (res.social) {
          let safeId = sanitizeSeedId(rawSocials[i]?.id, res.social.id);
          if (seenSocialIds.has(safeId)) safeId = res.social.id;
          seenSocialIds.add(safeId);
          socials.push({ ...res.social, id: safeId });
        }
      }

      const saved = await saveCatalog(store, {
        categories: finalCats,
        apps,
        socials: socials.length > 0 ? socials : null,
        articles: catalog.articles,
      });
      return jsonResponse(saved, 201);
    }

    if (entity === 'category') {
      if (req.method === 'POST') {
        const taken = new Set(catalog.categories.map((c) => c.id));
        const res = validateAndNormalizeCategory(
          body.category ?? body,
          null,
          catalog.categories.length,
          taken
        );
        if (res.error || !res.category) return jsonResponse({ error: res.error }, 400);
        const saved = await saveCatalog(store, {
          ...catalog,
          categories: [...catalog.categories, res.category],
        });
        return jsonResponse({ category: res.category, ...saved }, 201);
      }

      if (req.method === 'PUT') {
        if (body.action === 'reorder' && Array.isArray(body.orderedIds)) {
          const map = new Map(catalog.categories.map((c) => [c.id, c]));
          const reordered: CategoryRecord[] = [];
          for (const id of body.orderedIds) {
            if (typeof id === 'string' && map.has(id)) {
              reordered.push(map.get(id)!);
              map.delete(id);
            }
          }
          for (const leftover of map.values()) reordered.push(leftover);
          const saved = await saveCatalog(store, {
            ...catalog,
            categories: reordered.map((c, idx) => ({ ...c, order: idx })),
          });
          return jsonResponse(saved);
        }

        const incoming = body.category ?? body;
        const targetId = typeof incoming?.id === 'string' ? incoming.id : '';
        const existing = catalog.categories.find((c) => c.id === targetId);
        if (!existing) return jsonResponse({ error: 'القسم غير موجود.' }, 404);

        const res = validateAndNormalizeCategory(
          { ...existing, ...incoming, id: existing.id },
          existing,
          existing.order ?? 0
        );
        if (res.error || !res.category) return jsonResponse({ error: res.error }, 400);

        const saved = await saveCatalog(store, {
          ...catalog,
          categories: catalog.categories.map((c) =>
            c.id === existing.id ? res.category! : c
          ),
        });
        return jsonResponse({ category: res.category, ...saved });
      }

      if (req.method === 'DELETE') {
        const targetId = typeof body.id === 'string' ? body.id : '';
        const existing = catalog.categories.find((c) => c.id === targetId);
        if (!existing) return jsonResponse({ error: 'القسم غير موجود.' }, 404);
        if (existing.kind === 'social' || existing.id === 'social') {
          return jsonResponse({ error: 'لا يمكن حذف قسم الروابط الشخصية والتواصل.' }, 400);
        }
        const remainingAppCats = catalog.categories.filter(
          (c) => c.id !== targetId && c.kind !== 'social' && c.id !== 'social'
        );
        if (remainingAppCats.length === 0) {
          return jsonResponse({ error: 'يجب الإبقاء على قسم واحد للتطبيقات على الأقل.' }, 400);
        }
        const hasApps = catalog.apps.some((a) => a.category === targetId);
        const reassignTo =
          typeof body.reassignTo === 'string' &&
          remainingAppCats.some((c) => c.id === body.reassignTo)
            ? body.reassignTo
            : remainingAppCats[0].id;
        if (hasApps && body.confirmReassign !== true) {
          return jsonResponse(
            {
              error: 'يحتوي هذا القسم على تطبيقات. انقلها أولاً أو أكّد النقل التلقائي.',
              requiresReassign: true,
            },
            409
          );
        }

        const nextApps = hasApps
          ? catalog.apps.map((a) => {
              if (a.category !== targetId) return a;
              const targetMeta = remainingAppCats.find((c) => c.id === reassignTo);
              return {
                ...a,
                category: reassignTo,
                categoryLabel: targetMeta?.title || a.categoryLabel,
                accent:
                  targetMeta?.accent && ['violet', 'navy', 'emerald', 'indigo'].includes(targetMeta.accent)
                    ? targetMeta.accent
                    : a.accent,
              };
            })
          : catalog.apps;

        const saved = await saveCatalog(store, {
          ...catalog,
          categories: catalog.categories.filter((c) => c.id !== targetId),
          apps: nextApps,
        });
        return jsonResponse(saved);
      }

      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    if (entity === 'social') {
      const currentSocials = Array.isArray(catalog.socials) ? catalog.socials : [];

      if (req.method === 'POST') {
        const res = validateAndNormalizeSocial(
          body.social ?? body,
          null,
          currentSocials.length
        );
        if (res.error || !res.social) return jsonResponse({ error: res.error }, 400);
        const saved = await saveCatalog(store, {
          ...catalog,
          socials: [...currentSocials, res.social],
        });
        return jsonResponse({ social: res.social, ...saved }, 201);
      }

      if (req.method === 'PUT') {
        if (body.action === 'reorder' && Array.isArray(body.orderedIds)) {
          const map = new Map(currentSocials.map((s) => [s.id, s]));
          const reordered: SocialRecord[] = [];
          for (const id of body.orderedIds) {
            if (typeof id === 'string' && map.has(id)) {
              reordered.push(map.get(id)!);
              map.delete(id);
            }
          }
          for (const leftover of map.values()) reordered.push(leftover);
          const saved = await saveCatalog(store, {
            ...catalog,
            socials: reordered.map((s, idx) => ({ ...s, order: idx })),
          });
          return jsonResponse(saved);
        }

        const incoming = body.social ?? body;
        const targetId = typeof incoming?.id === 'string' ? incoming.id : '';
        const existing = currentSocials.find((s) => s.id === targetId);
        if (!existing) return jsonResponse({ error: 'الرابط غير موجود.' }, 404);

        const res = validateAndNormalizeSocial(
          { ...existing, ...incoming, id: existing.id },
          existing,
          existing.order ?? 0
        );
        if (res.error || !res.social) return jsonResponse({ error: res.error }, 400);
        const saved = await saveCatalog(store, {
          ...catalog,
          socials: currentSocials.map((s) => (s.id === existing.id ? res.social! : s)),
        });
        return jsonResponse({ social: res.social, ...saved });
      }

      if (req.method === 'DELETE') {
        const targetId = typeof body.id === 'string' ? body.id : '';
        const nextSocials = currentSocials.filter((s) => s.id !== targetId);
        if (nextSocials.length === currentSocials.length) {
          return jsonResponse({ error: 'الرابط غير موجود.' }, 404);
        }
        const saved = await saveCatalog(store, {
          ...catalog,
          socials: nextSocials,
        });
        return jsonResponse(saved);
      }

      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    if (entity === 'article') {
      const currentArticles = Array.isArray(catalog.articles) ? catalog.articles : [];

      if (req.method === 'POST') {
        const res = validateAndNormalizeArticle(body.article ?? body, null);
        if (res.error || !res.article) return jsonResponse({ error: res.error }, 400);
        const saved = await saveCatalog(store, {
          ...catalog,
          articles: sortArticlesNewestFirst([res.article, ...currentArticles]),
        });
        return jsonResponse({ article: res.article, ...saved }, 201);
      }

      if (req.method === 'PUT') {
        const incoming = body.article ?? body;
        const targetId = typeof incoming?.id === 'string' ? incoming.id : '';
        const existing = currentArticles.find((art) => art.id === targetId);
        if (!existing) return jsonResponse({ error: 'المقال غير موجود.' }, 404);

        const res = validateAndNormalizeArticle(
          { ...existing, ...incoming, id: existing.id },
          existing
        );
        if (res.error || !res.article) return jsonResponse({ error: res.error }, 400);
        const saved = await saveCatalog(store, {
          ...catalog,
          articles: sortArticlesNewestFirst(
            currentArticles.map((art) => (art.id === existing.id ? res.article! : art))
          ),
        });
        return jsonResponse({ article: res.article, ...saved });
      }

      if (req.method === 'DELETE') {
        const targetId = typeof body.id === 'string' ? body.id : '';
        if (!targetId) return jsonResponse({ error: 'معرّف المقال مطلوب للحذف.' }, 400);
        const nextArticles = currentArticles.filter((art) => art.id !== targetId);
        if (nextArticles.length === currentArticles.length) {
          return jsonResponse({ error: 'المقال غير موجود.' }, 404);
        }
        const saved = await saveCatalog(store, {
          ...catalog,
          articles: nextArticles,
        });
        return jsonResponse(saved);
      }

      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    if (req.method === 'POST') {
      const res = validateAndNormalizeApp(
        body.app ?? body,
        null,
        catalog.apps.length,
        catalog.categories
      );
      if (res.error || !res.app) return jsonResponse({ error: res.error }, 400);
      const saved = await saveCatalog(store, {
        ...catalog,
        apps: [...catalog.apps, res.app],
      });
      return jsonResponse({ app: res.app, ...saved }, 201);
    }

    if (req.method === 'PUT') {
      if (body.action === 'reorder' && Array.isArray(body.orderedIds)) {
        const map = new Map(catalog.apps.map((a) => [a.id, a]));
        const reordered: AppRecord[] = [];
        for (const id of body.orderedIds) {
          if (typeof id === 'string' && map.has(id)) {
            reordered.push(map.get(id)!);
            map.delete(id);
          }
        }
        for (const leftover of map.values()) reordered.push(leftover);
        const saved = await saveCatalog(store, {
          ...catalog,
          apps: reordered.map((a, idx) => ({ ...a, order: idx })),
        });
        return jsonResponse(saved);
      }

      const incoming = body.app ?? body;
      const targetId = typeof incoming?.id === 'string' ? incoming.id : '';
      const existing = catalog.apps.find((a) => a.id === targetId);
      if (!existing) return jsonResponse({ error: 'التطبيق غير موجود.' }, 404);

      const res = validateAndNormalizeApp(
        { ...existing, ...incoming, id: existing.id },
        existing,
        existing.order ?? 0,
        catalog.categories
      );
      if (res.error || !res.app) return jsonResponse({ error: res.error }, 400);

      const nextApps = sortByOrder(
        catalog.apps.map((a) => (a.id === existing.id ? res.app! : a))
      );
      const saved = await saveCatalog(store, {
        ...catalog,
        apps: nextApps,
      });
      return jsonResponse({ app: res.app, ...saved });
    }

    if (req.method === 'DELETE') {
      const targetId = typeof body.id === 'string' ? body.id : '';
      if (!targetId) return jsonResponse({ error: 'معرّف التطبيق مطلوب للحذف.' }, 400);
      const nextApps = catalog.apps.filter((a) => a.id !== targetId);
      if (nextApps.length === catalog.apps.length) {
        return jsonResponse({ error: 'التطبيق غير موجود.' }, 404);
      }
      const saved = await saveCatalog(store, {
        ...catalog,
        apps: nextApps,
      });
      return jsonResponse(saved);
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch (err) {
    console.error('/api/admin-manage-links error:', err);
    return jsonResponse({ error: 'حدث خطأ أثناء حفظ البيانات.' }, 500);
  }
}

export async function handleArticlesApi(
  req: Request,
  store: StorageBackend,
  routeArticleId = ''
): Promise<Response> {
  try {
    const cleanRouteId = cleanText(routeArticleId, 80);

    if (req.method === 'GET') {
      const catalog = await readCatalog(store);
      const published = sortArticlesNewestFirst(
        (catalog?.articles || []).filter((art) => art && art.status !== 'hidden')
      );

      if (cleanRouteId) {
        const found = published.find((art) => art.id === cleanRouteId);
        if (!found) {
          return jsonResponse({ error: 'المقال غير موجود.' }, 404);
        }
        return jsonResponse({ ok: true, article: found });
      }

      return jsonResponse({
        ok: true,
        articles: published,
        updatedAt: catalog?.updatedAt || null,
      });
    }

    const secret = await resolveSessionSecret(store);
    if (!(await isAuthorizedRequest(req, secret))) {
      return jsonResponse({ error: 'غير مصرح — يرجى تسجيل الدخول أولاً.' }, 401);
    }

    if (!isValidCsrfRequest(req)) {
      return jsonResponse({ error: 'طلب غير موثوق المصدر.' }, 403);
    }

    const existingCatalog = await readCatalog(store);
    const catalog: CatalogData = existingCatalog || buildDefaultCatalog();
    const currentArticles = Array.isArray(catalog.articles) ? catalog.articles : [];

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      if (!body) {
        return jsonResponse({ error: 'بيانات الطلب غير صالحة.' }, 400);
      }
      const res = validateAndNormalizeArticle(body.article ?? body, null);
      if (res.error || !res.article) {
        return jsonResponse({ error: res.error }, 400);
      }
      const saved = await saveCatalog(store, {
        ...catalog,
        articles: sortArticlesNewestFirst([res.article, ...currentArticles]),
      });
      return jsonResponse({ ok: true, article: res.article, ...saved }, 201);
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      const body = await readJsonBody(req);
      if (!body) {
        return jsonResponse({ error: 'بيانات الطلب غير صالحة.' }, 400);
      }
      const incoming = body.article ?? body;
      const targetId = cleanRouteId || cleanText(incoming?.id, 80);
      const existing = currentArticles.find((art) => art.id === targetId);
      if (!existing) {
        return jsonResponse({ error: 'المقال غير موجود.' }, 404);
      }
      const res = validateAndNormalizeArticle(
        { ...existing, ...incoming, id: existing.id },
        existing
      );
      if (res.error || !res.article) {
        return jsonResponse({ error: res.error }, 400);
      }
      const saved = await saveCatalog(store, {
        ...catalog,
        articles: sortArticlesNewestFirst(
          currentArticles.map((art) => (art.id === existing.id ? res.article! : art))
        ),
      });
      return jsonResponse({ ok: true, article: res.article, ...saved });
    }

    if (req.method === 'DELETE') {
      const body = (await readJsonBody(req)) || {};
      const targetId = cleanRouteId || cleanText(body?.id, 80);
      if (!targetId) {
        return jsonResponse({ error: 'معرّف المقال مطلوب للحذف.' }, 400);
      }
      const nextArticles = currentArticles.filter((art) => art.id !== targetId);
      if (nextArticles.length === currentArticles.length) {
        return jsonResponse({ error: 'المقال غير موجود.' }, 404);
      }
      const saved = await saveCatalog(store, {
        ...catalog,
        articles: nextArticles,
      });
      return jsonResponse({ ok: true, ...saved });
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch (err) {
    console.error('/api/articles error:', err);
    return jsonResponse({ error: 'حدث خطأ أثناء معالجة المقال.' }, 500);
  }
}

export async function handleSitemap(req: Request, store: StorageBackend): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405 });
  }
  const baseUrl = resolveBaseUrl(req, store.getEnv('APP_URL') || '');
  try {
    const catalog = await readCatalog(store);
    const publishedArticles = sortArticlesNewestFirst(
      (catalog?.articles || []).filter((art) => art && art.status !== 'hidden')
    );
    const xml = generateSitemapXml(publishedArticles, baseUrl);
    return new Response(req.method === 'HEAD' ? null : xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'no-cache, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    console.error('GET /sitemap.xml error:', err);
    const xml = generateSitemapXml([], baseUrl);
    return new Response(req.method === 'HEAD' ? null : xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }
}

export function handleRobots(req: Request, store: StorageBackend): Response {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405 });
  }
  const baseUrl = resolveBaseUrl(req, store.getEnv('APP_URL') || '');
  const body = generateRobotsTxt(baseUrl);
  return new Response(req.method === 'HEAD' ? null : body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function handleArticlesSsr(
  req: Request,
  store: StorageBackend,
  htmlTemplate: string
): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405 });
  }
  const baseUrl = resolveBaseUrl(req, store.getEnv('APP_URL') || '');
  const urlObj = new URL(req.url, baseUrl);
  const pathname = urlObj.pathname.replace(/\/+$/, '') || '/articles';
  const match = pathname.match(/^\/articles\/([^/]+)$/);
  const articleId = match ? decodeURIComponent(match[1]) : '';

  if (!articleId) {
    const html = injectArticlesListMetaTags(htmlTemplate, baseUrl);
    return new Response(req.method === 'HEAD' ? null : html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const catalog = await readCatalog(store);
  const article = (catalog?.articles || []).find(
    (art) => art && art.id === articleId && art.status !== 'hidden'
  );

  if (!article) {
    const html = injectNotFoundArticleMetaTags(htmlTemplate, baseUrl, articleId);
    return new Response(req.method === 'HEAD' ? null : html, {
      status: 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const html = injectArticleMetaTags(htmlTemplate, article, baseUrl);
  return new Response(req.method === 'HEAD' ? null : html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
