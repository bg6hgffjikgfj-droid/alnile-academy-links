import {
  getEnvSessionSecret,
  isAuthorizedRequest,
  isValidCsrfRequest,
} from '../lib/auth.mjs';
import {
  DEFAULT_CATEGORIES,
  getOrCreateSessionSecretFromBlobs,
  isDummyExampleUrl,
  jsonResponse,
  readCatalogFromBlobs,
  sanitizeSeedId,
  sortArticlesNewestFirst,
  sortByOrder,
  validateAndNormalizeApp,
  validateAndNormalizeArticle,
  validateAndNormalizeCategory,
  validateAndNormalizeSocial,
  writeCatalogToBlobs,
} from '../lib/storage.mjs';

async function loadWorkingCatalog() {
  const existing = await readCatalogFromBlobs();
  if (existing) {
    return {
      ...existing,
      articles: Array.isArray(existing.articles) ? existing.articles : [],
    };
  }
  return {
    initialized: false,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    apps: [],
    socials: null,
    articles: [],
    updatedAt: null,
  };
}

export default async function handler(req) {
  try {
    const secret = getEnvSessionSecret() || (await getOrCreateSessionSecretFromBlobs());
    if (!isAuthorizedRequest(req, secret)) {
      return jsonResponse({ error: 'غير مصرح — يرجى تسجيل الدخول أولاً.' }, 401);
    }

    if (req.method === 'GET') {
      const catalog = await readCatalogFromBlobs();
      return jsonResponse({
        initialized: catalog !== null,
        categories: catalog?.categories || DEFAULT_CATEGORIES,
        apps: catalog?.apps || [],
        socials: catalog?.socials ?? null,
        articles: sortArticlesNewestFirst(catalog?.articles || []),
        updatedAt: catalog?.updatedAt || null,
      });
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

    const catalog = await loadWorkingCatalog();
    const entity = body?.entity || 'app';

    // 1) One-time import from links.js (categories + apps + socials, excluding dummy example.com)
    if (req.method === 'POST' && body?.action === 'seed') {
      const existing = await readCatalogFromBlobs();
      if (existing && (existing.apps.length > 0 || (existing.socials && existing.socials.length > 0))) {
        return jsonResponse({
          initialized: true,
          categories: existing.categories,
          apps: existing.apps,
          socials: existing.socials,
          updatedAt: existing.updatedAt,
        });
      }

      const rawCats = Array.isArray(body?.categories) && body.categories.length > 0
        ? body.categories
        : DEFAULT_CATEGORIES;
      const cats = [];
      const seenCatIds = new Set();
      for (let i = 0; i < rawCats.length; i++) {
        const res = validateAndNormalizeCategory(rawCats[i], null, i, seenCatIds);
        if (res.category) {
          const safeId = sanitizeSeedId(rawCats[i]?.id, res.category.id);
          const finalId = seenCatIds.has(safeId) ? res.category.id : safeId;
          seenCatIds.add(finalId);
          cats.push({ ...res.category, id: finalId });
        }
      }
      const finalCats = cats.length > 0 ? cats : DEFAULT_CATEGORIES;

      const rawApps = Array.isArray(body?.apps) ? body.apps : [];
      const apps = [];
      const seenAppIds = new Set();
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

      const rawSocials = Array.isArray(body?.socials) ? body.socials : [];
      const socials = [];
      const seenSocialIds = new Set();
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

      const saved = await writeCatalogToBlobs({
        categories: finalCats,
        apps,
        socials: socials.length > 0 ? socials : null,
      });
      return jsonResponse(saved, 201);
    }

    // 2) Categories CRUD
    if (entity === 'category') {
      if (req.method === 'POST') {
        const taken = new Set(catalog.categories.map((c) => c.id));
        const res = validateAndNormalizeCategory(
          body?.category ?? body,
          null,
          catalog.categories.length,
          taken
        );
        if (res.error) return jsonResponse({ error: res.error }, 400);
        const saved = await writeCatalogToBlobs({
          ...catalog,
          categories: [...catalog.categories, res.category],
        });
        return jsonResponse({ category: res.category, ...saved }, 201);
      }

      if (req.method === 'PUT') {
        if (body?.action === 'reorder' && Array.isArray(body?.orderedIds)) {
          const map = new Map(catalog.categories.map((c) => [c.id, c]));
          const reordered = [];
          for (const id of body.orderedIds) {
            if (typeof id === 'string' && map.has(id)) {
              reordered.push(map.get(id));
              map.delete(id);
            }
          }
          for (const leftover of map.values()) reordered.push(leftover);
          const saved = await writeCatalogToBlobs({
            ...catalog,
            categories: reordered.map((c, idx) => ({ ...c, order: idx })),
          });
          return jsonResponse(saved);
        }

        const incoming = body?.category ?? body;
        const targetId = typeof incoming?.id === 'string' ? incoming.id : '';
        const existing = catalog.categories.find((c) => c.id === targetId);
        if (!existing) return jsonResponse({ error: 'القسم غير موجود.' }, 404);

        const res = validateAndNormalizeCategory(
          { ...existing, ...incoming, id: existing.id },
          existing,
          existing.order ?? 0
        );
        if (res.error) return jsonResponse({ error: res.error }, 400);

        const nextCategories = catalog.categories.map((c) =>
          c.id === existing.id ? res.category : c
        );
        const saved = await writeCatalogToBlobs({
          ...catalog,
          categories: nextCategories,
        });
        return jsonResponse({ category: res.category, ...saved });
      }

      if (req.method === 'DELETE') {
        const targetId = typeof body?.id === 'string' ? body.id : '';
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
          typeof body?.reassignTo === 'string' &&
          remainingAppCats.some((c) => c.id === body.reassignTo)
            ? body.reassignTo
            : remainingAppCats[0].id;
        if (hasApps && body?.confirmReassign !== true) {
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

        const saved = await writeCatalogToBlobs({
          ...catalog,
          categories: catalog.categories.filter((c) => c.id !== targetId),
          apps: nextApps,
        });
        return jsonResponse(saved);
      }

      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    // 3) Social / Personal Links CRUD
    if (entity === 'social') {
      const currentSocials = Array.isArray(catalog.socials) ? catalog.socials : [];

      if (req.method === 'POST') {
        const res = validateAndNormalizeSocial(
          body?.social ?? body,
          null,
          currentSocials.length
        );
        if (res.error) return jsonResponse({ error: res.error }, 400);
        const saved = await writeCatalogToBlobs({
          ...catalog,
          socials: [...currentSocials, res.social],
        });
        return jsonResponse({ social: res.social, ...saved }, 201);
      }

      if (req.method === 'PUT') {
        if (body?.action === 'reorder' && Array.isArray(body?.orderedIds)) {
          const map = new Map(currentSocials.map((s) => [s.id, s]));
          const reordered = [];
          for (const id of body.orderedIds) {
            if (typeof id === 'string' && map.has(id)) {
              reordered.push(map.get(id));
              map.delete(id);
            }
          }
          for (const leftover of map.values()) reordered.push(leftover);
          const saved = await writeCatalogToBlobs({
            ...catalog,
            socials: reordered.map((s, idx) => ({ ...s, order: idx })),
          });
          return jsonResponse(saved);
        }

        const incoming = body?.social ?? body;
        const targetId = typeof incoming?.id === 'string' ? incoming.id : '';
        const existing = currentSocials.find((s) => s.id === targetId);
        if (!existing) return jsonResponse({ error: 'الرابط غير موجود.' }, 404);

        const res = validateAndNormalizeSocial(
          { ...existing, ...incoming, id: existing.id },
          existing,
          existing.order ?? 0
        );
        if (res.error) return jsonResponse({ error: res.error }, 400);
        const saved = await writeCatalogToBlobs({
          ...catalog,
          socials: currentSocials.map((s) => (s.id === existing.id ? res.social : s)),
        });
        return jsonResponse({ social: res.social, ...saved });
      }

      if (req.method === 'DELETE') {
        const targetId = typeof body?.id === 'string' ? body.id : '';
        const nextSocials = currentSocials.filter((s) => s.id !== targetId);
        if (nextSocials.length === currentSocials.length) {
          return jsonResponse({ error: 'الرابط غير موجود.' }, 404);
        }
        const saved = await writeCatalogToBlobs({
          ...catalog,
          socials: nextSocials,
        });
        return jsonResponse(saved);
      }

      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    // 3.5) Articles CRUD (same auth + CSRF protection as links)
    if (entity === 'article') {
      const currentArticles = Array.isArray(catalog.articles) ? catalog.articles : [];

      if (req.method === 'POST') {
        const res = validateAndNormalizeArticle(body?.article ?? body, null);
        if (res.error) return jsonResponse({ error: res.error }, 400);
        const saved = await writeCatalogToBlobs({
          ...catalog,
          articles: sortArticlesNewestFirst([res.article, ...currentArticles]),
        });
        return jsonResponse({ article: res.article, ...saved }, 201);
      }

      if (req.method === 'PUT') {
        const incoming = body?.article ?? body;
        const targetId = typeof incoming?.id === 'string' ? incoming.id : '';
        const existing = currentArticles.find((art) => art.id === targetId);
        if (!existing) return jsonResponse({ error: 'المقال غير موجود.' }, 404);

        const res = validateAndNormalizeArticle(
          { ...existing, ...incoming, id: existing.id },
          existing
        );
        if (res.error) return jsonResponse({ error: res.error }, 400);
        const saved = await writeCatalogToBlobs({
          ...catalog,
          articles: sortArticlesNewestFirst(
            currentArticles.map((art) => (art.id === existing.id ? res.article : art))
          ),
        });
        return jsonResponse({ article: res.article, ...saved });
      }

      if (req.method === 'DELETE') {
        const targetId = typeof body?.id === 'string' ? body.id : '';
        if (!targetId) return jsonResponse({ error: 'معرّف المقال مطلوب للحذف.' }, 400);
        const nextArticles = currentArticles.filter((art) => art.id !== targetId);
        if (nextArticles.length === currentArticles.length) {
          return jsonResponse({ error: 'المقال غير موجود.' }, 404);
        }
        const saved = await writeCatalogToBlobs({
          ...catalog,
          articles: nextArticles,
        });
        return jsonResponse(saved);
      }

      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    // 4) Apps CRUD (default entity === 'app')
    if (req.method === 'POST') {
      const res = validateAndNormalizeApp(
        body?.app ?? body,
        null,
        catalog.apps.length,
        catalog.categories
      );
      if (res.error) return jsonResponse({ error: res.error }, 400);
      const saved = await writeCatalogToBlobs({
        ...catalog,
        apps: [...catalog.apps, res.app],
      });
      return jsonResponse({ app: res.app, ...saved }, 201);
    }

    if (req.method === 'PUT') {
      if (body?.action === 'reorder' && Array.isArray(body?.orderedIds)) {
        const map = new Map(catalog.apps.map((a) => [a.id, a]));
        const reordered = [];
        for (const id of body.orderedIds) {
          if (typeof id === 'string' && map.has(id)) {
            reordered.push(map.get(id));
            map.delete(id);
          }
        }
        for (const leftover of map.values()) reordered.push(leftover);
        const saved = await writeCatalogToBlobs({
          ...catalog,
          apps: reordered.map((a, idx) => ({ ...a, order: idx })),
        });
        return jsonResponse(saved);
      }

      const incoming = body?.app ?? body;
      const targetId = typeof incoming?.id === 'string' ? incoming.id : '';
      const existing = catalog.apps.find((a) => a.id === targetId);
      if (!existing) return jsonResponse({ error: 'التطبيق غير موجود.' }, 404);

      const res = validateAndNormalizeApp(
        { ...existing, ...incoming, id: existing.id },
        existing,
        existing.order ?? 0,
        catalog.categories
      );
      if (res.error) return jsonResponse({ error: res.error }, 400);

      const nextApps = sortByOrder(
        catalog.apps.map((a) => (a.id === existing.id ? res.app : a))
      );
      const saved = await writeCatalogToBlobs({
        ...catalog,
        apps: nextApps,
      });
      return jsonResponse({ app: res.app, ...saved });
    }

    if (req.method === 'DELETE') {
      const targetId = typeof body?.id === 'string' ? body.id : '';
      if (!targetId) return jsonResponse({ error: 'معرّف التطبيق مطلوب للحذف.' }, 400);
      const nextApps = catalog.apps.filter((a) => a.id !== targetId);
      if (nextApps.length === catalog.apps.length) {
        return jsonResponse({ error: 'التطبيق غير موجود.' }, 404);
      }
      const saved = await writeCatalogToBlobs({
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

export const config = {
  path: '/api/admin-manage-links',
};
