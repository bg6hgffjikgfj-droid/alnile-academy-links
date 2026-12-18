import { jsonResponse, readCatalogFromBlobs } from '../lib/storage.mjs';

export default async function handler(req) {
  if (req.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const catalog = await readCatalogFromBlobs();
    if (!catalog) {
      return jsonResponse({ source: 'seed', apps: null });
    }
    const published = (catalog.apps || []).filter((item) => item && item.status !== 'hidden');
    return jsonResponse({ source: 'blobs', apps: published, updatedAt: catalog.updatedAt });
  } catch (err) {
    console.error('GET /api/apps error:', err);
    return jsonResponse({ error: 'تعذر قراءة التطبيقات حالياً.' }, 500);
  }
}

export const config = {
  path: '/api/apps',
};
