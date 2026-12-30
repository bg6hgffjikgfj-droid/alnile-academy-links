import {
  DEFAULT_CATEGORIES,
  jsonResponse,
  readCatalogFromBlobs,
  sortArticlesNewestFirst,
} from '../lib/storage.mjs';

export default async function handler(req) {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const catalog = await readCatalogFromBlobs();
    if (!catalog) {
      // Null signals Blobs has not been initialized yet; frontend keeps links.js fallback
      return jsonResponse({
        source: 'seed',
        initialized: false,
        categories: DEFAULT_CATEGORIES,
        apps: null,
        socials: null,
        articles: [],
        updatedAt: null,
      });
    }

    const publishedApps = (catalog.apps || []).filter((item) => item && item.status !== 'hidden');
    const publishedSocials = Array.isArray(catalog.socials)
      ? catalog.socials.filter((item) => item && item.status !== 'hidden')
      : null;
    const publishedArticles = sortArticlesNewestFirst(
      (catalog.articles || []).filter((item) => item && item.status !== 'hidden')
    );

    return jsonResponse({
      source: 'blobs',
      initialized: true,
      categories: catalog.categories || DEFAULT_CATEGORIES,
      apps: publishedApps,
      socials: publishedSocials,
      articles: publishedArticles,
      updatedAt: catalog.updatedAt || null,
    });
  } catch (err) {
    console.error('GET /api/public-links error:', err);
    return jsonResponse({ error: 'تعذر جلب البيانات الحية حالياً.' }, 500);
  }
}

export const config = {
  path: '/api/public-links',
};
