import {
  injectArticleMetaTags,
  injectArticlesListMetaTags,
  injectNotFoundArticleMetaTags,
  resolveBaseUrl,
} from '../lib/seo.mjs';
import { readCatalogFromBlobs } from '../lib/storage.mjs';

export default async function handler(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405 });
  }

  const baseUrl = resolveBaseUrl(req);
  let urlObj;
  try {
    urlObj = new URL(req.url);
  } catch {
    urlObj = new URL('/articles', baseUrl);
  }

  const pathname = urlObj.pathname.replace(/\/+$/, '') || '/articles';
  const match = pathname.match(/^\/articles\/([^/]+)$/);
  const articleId = match ? decodeURIComponent(match[1]) : '';

  let htmlTemplate = '';
  try {
    const templateRes = await fetch(`${baseUrl}/index.html`, {
      headers: { Accept: 'text/html' },
    });
    if (templateRes.ok) {
      htmlTemplate = await templateRes.text();
    }
  } catch (err) {
    console.error('Failed to fetch index.html template:', err);
  }

  if (!htmlTemplate) {
    return new Response('Service temporarily unavailable', { status: 503 });
  }

  try {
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

    const catalog = await readCatalogFromBlobs();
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
  } catch (err) {
    console.error('article-page function error:', err);
    return new Response(htmlTemplate, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }
}

export const config = {
  path: ['/articles', '/articles/:id'],
};
