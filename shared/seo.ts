import type { ArticleRecord } from './catalog.ts';

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildExcerpt(text: unknown, maxLen = 155): string {
  const normalized = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return '';
  if (normalized.length <= maxLen) return normalized;
  const sliced = normalized.slice(0, maxLen).trim();
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > maxLen * 0.65 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut}…`;
}

function getHeader(req: any, name: string): string {
  if (!req) return '';
  const lower = name.toLowerCase();
  if (typeof req.headers?.get === 'function') {
    return req.headers.get(lower) || req.headers.get(name) || '';
  }
  const raw = req.headers?.[lower] ?? req.headers?.[name];
  if (Array.isArray(raw)) return raw[0] || '';
  return typeof raw === 'string' ? raw : '';
}

function isSafeHost(host: string): boolean {
  return /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(host);
}

export function resolveBaseUrl(req: any, configuredAppUrl = ''): string {
  const configured = configuredAppUrl ? configuredAppUrl.trim().replace(/\/+$/, '') : '';
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }

  const forwardedHost = getHeader(req, 'x-forwarded-host').split(',')[0].trim();
  const rawHost = forwardedHost || getHeader(req, 'host').split(',')[0].trim();
  const forwardedProto = getHeader(req, 'x-forwarded-proto').split(',')[0].trim().toLowerCase();

  if (rawHost && isSafeHost(rawHost)) {
    const isLocal =
      rawHost.startsWith('localhost') ||
      rawHost.startsWith('127.0.0.1') ||
      rawHost.startsWith('0.0.0.0');
    const proto =
      forwardedProto === 'http' || forwardedProto === 'https'
        ? forwardedProto
        : isLocal
          ? 'http'
          : 'https';
    return `${proto}://${rawHost}`;
  }

  if (req?.url) {
    try {
      return new URL(req.url).origin;
    } catch {
      // Fallback below
    }
  }

  return 'http://localhost:3000';
}

function resolveAbsoluteImageUrl(imageUrl: unknown, baseUrl: string): string {
  const trimmed = String(imageUrl ?? '').trim();
  if (!trimmed) return `${baseUrl}/assets/pwa-512x512.png`;
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
    return `${baseUrl}${trimmed}`;
  }
  return `${baseUrl}/assets/pwa-512x512.png`;
}

function replaceOrAppendMeta(html: string, pattern: RegExp, replacement: string): string {
  if (pattern.test(html)) {
    return html.replace(pattern, replacement);
  }
  return html.replace('</head>', `    ${replacement}\n  </head>`);
}

function escapeJsonForScriptTag(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export interface SeoMetaOptions {
  title: string;
  description: string;
  url: string;
  imageUrl: string;
  ogType?: string;
  robots?: string;
  jsonLd?: Record<string, unknown> | null;
  publishedTime?: string;
  modifiedTime?: string;
}

export function injectSeoMeta(htmlTemplate: string, opts: SeoMetaOptions): string {
  const {
    title,
    description,
    url,
    imageUrl,
    ogType = 'website',
    robots = 'index, follow',
    jsonLd = null,
    publishedTime = '',
    modifiedTime = '',
  } = opts;

  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeUrl = escapeHtml(url);
  const safeImg = escapeHtml(imageUrl);
  const safeRobots = escapeHtml(robots);

  let html = htmlTemplate;

  html = replaceOrAppendMeta(html, /<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  html = replaceOrAppendMeta(
    html,
    /<meta\s+name="description"[\s\S]*?\/>/i,
    `<meta name="description" content="${safeDesc}" />`
  );
  html = replaceOrAppendMeta(
    html,
    /<meta\s+name="robots"[\s\S]*?\/>/i,
    `<meta name="robots" content="${safeRobots}" />`
  );

  html = replaceOrAppendMeta(
    html,
    /<meta\s+property="og:type"[\s\S]*?\/>/i,
    `<meta property="og:type" content="${escapeHtml(ogType)}" />`
  );
  html = replaceOrAppendMeta(
    html,
    /<meta\s+property="og:title"[\s\S]*?\/>/i,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  html = replaceOrAppendMeta(
    html,
    /<meta\s+property="og:description"[\s\S]*?\/>/i,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  html = replaceOrAppendMeta(
    html,
    /<meta\s+property="og:image"[\s\S]*?\/>/i,
    `<meta property="og:image" content="${safeImg}" />`
  );
  html = replaceOrAppendMeta(
    html,
    /<meta\s+property="og:url"[\s\S]*?\/>/i,
    `<meta property="og:url" content="${safeUrl}" />`
  );

  html = replaceOrAppendMeta(
    html,
    /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  html = replaceOrAppendMeta(
    html,
    /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );
  html = replaceOrAppendMeta(
    html,
    /<meta\s+name="twitter:image"[\s\S]*?\/>/i,
    `<meta name="twitter:image" content="${safeImg}" />`
  );

  html = replaceOrAppendMeta(
    html,
    /<link\s+rel="canonical"[\s\S]*?\/>/i,
    `<link rel="canonical" href="${safeUrl}" />`
  );

  if (publishedTime) {
    html = replaceOrAppendMeta(
      html,
      /<meta\s+property="article:published_time"[\s\S]*?\/>/i,
      `<meta property="article:published_time" content="${escapeHtml(publishedTime)}" />`
    );
  }
  if (modifiedTime) {
    html = replaceOrAppendMeta(
      html,
      /<meta\s+property="article:modified_time"[\s\S]*?\/>/i,
      `<meta property="article:modified_time" content="${escapeHtml(modifiedTime)}" />`
    );
  }

  if (jsonLd) {
    const scriptBlock = `<script type="application/ld+json">${escapeJsonForScriptTag(jsonLd)}</script>`;
    html = html.replace(
      /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
      scriptBlock
    );
  }

  return html;
}

export function injectArticlesListMetaTags(htmlTemplate: string, baseUrl: string): string {
  const url = `${baseUrl}/articles`;
  const title = 'المقالات | روابطي';
  const description = 'اقرأ أحدث المقالات والشروحات المنشورة في منصة روابطي.';
  const imageUrl = `${baseUrl}/assets/pwa-512x512.png`;

  return injectSeoMeta(htmlTemplate, {
    title,
    description,
    url,
    imageUrl,
    ogType: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      description,
      url,
      inLanguage: 'ar',
    },
  });
}

export function injectArticleMetaTags(
  htmlTemplate: string,
  article: ArticleRecord,
  baseUrl: string
): string {
  const url = `${baseUrl}/articles/${encodeURIComponent(article.id)}`;
  const rawTitle = String(article.title || 'مقال').trim();
  const title = `${rawTitle} | روابطي`;
  const customDesc = String(article.description || '').trim();
  const description =
    customDesc || buildExcerpt(article.content, 155) || `اقرأ مقال "${rawTitle}" على منصة روابطي.`;
  const imageUrl = resolveAbsoluteImageUrl(article.imageUrl, baseUrl);

  return injectSeoMeta(htmlTemplate, {
    title,
    description,
    url,
    imageUrl,
    ogType: 'article',
    publishedTime: article.createdAt || '',
    modifiedTime: article.updatedAt || article.createdAt || '',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: rawTitle,
      description,
      image: [imageUrl],
      datePublished: article.createdAt || undefined,
      dateModified: article.updatedAt || article.createdAt || undefined,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': url,
      },
      publisher: {
        '@type': 'Organization',
        name: 'روابطي | My Links',
      },
      inLanguage: 'ar',
    },
  });
}

export function injectNotFoundArticleMetaTags(
  htmlTemplate: string,
  baseUrl: string,
  articleId = ''
): string {
  const safePath = articleId ? `/articles/${encodeURIComponent(articleId)}` : '/articles';
  return injectSeoMeta(htmlTemplate, {
    title: 'المقال غير موجود | روابطي',
    description: 'المقال المطلوب غير متاح أو تم إخفاؤه. تصفح المقالات المنشورة في روابطي.',
    url: `${baseUrl}${safePath}`,
    imageUrl: `${baseUrl}/assets/pwa-512x512.png`,
    ogType: 'website',
    robots: 'noindex, nofollow',
  });
}

function formatDateYmd(iso?: string): string {
  const ms = Date.parse(String(iso || ''));
  if (!Number.isFinite(ms)) return new Date().toISOString().slice(0, 10);
  return new Date(ms).toISOString().slice(0, 10);
}

export function generateSitemapXml(publishedArticles: ArticleRecord[], baseUrl: string): string {
  const latestUpdate =
    publishedArticles?.[0]?.updatedAt ||
    publishedArticles?.[0]?.createdAt ||
    new Date().toISOString();

  const entries = [
    {
      loc: `${baseUrl}/`,
      lastmod: formatDateYmd(latestUpdate),
      changefreq: 'weekly',
      priority: '1.0',
    },
    {
      loc: `${baseUrl}/articles`,
      lastmod: formatDateYmd(latestUpdate),
      changefreq: 'daily',
      priority: '0.9',
    },
  ];

  for (const article of Array.isArray(publishedArticles) ? publishedArticles : []) {
    if (!article || article.status === 'hidden' || !article.id) continue;
    entries.push({
      loc: `${baseUrl}/articles/${encodeURIComponent(article.id)}`,
      lastmod: formatDateYmd(article.updatedAt || article.createdAt),
      changefreq: 'monthly',
      priority: '0.8',
    });
  }

  const urlsXml = entries
    .map(
      (item) => `  <url>
    <loc>${escapeXml(item.loc)}</loc>
    <lastmod>${escapeXml(item.lastmod)}</lastmod>
    <changefreq>${escapeXml(item.changefreq)}</changefreq>
    <priority>${escapeXml(item.priority)}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>
`;
}

export function generateRobotsTxt(baseUrl: string): string {
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin.html
Disallow: /api/

Sitemap: ${baseUrl}/sitemap.xml
`;
}
