import { generateSitemapXml, resolveBaseUrl } from '../lib/seo.mjs';
import { readCatalogFromBlobs, sortArticlesNewestFirst } from '../lib/storage.mjs';

export default async function handler(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405 });
  }

  try {
    const catalog = await readCatalogFromBlobs();
    const publishedArticles = sortArticlesNewestFirst(
      (catalog?.articles || []).filter((art) => art && art.status !== 'hidden')
    );
    const baseUrl = resolveBaseUrl(req);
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
    const baseUrl = resolveBaseUrl(req);
    const xml = generateSitemapXml([], baseUrl);
    return new Response(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }
}

export const config = {
  path: '/sitemap.xml',
};
