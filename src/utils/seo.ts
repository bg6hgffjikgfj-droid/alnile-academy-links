import { Lang } from '../types';

export function buildArticleExcerpt(text: string, maxLen = 155): string {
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

export function formatArticleDate(iso: string, lang: Lang): string {
  const ms = Date.parse(String(iso || ''));
  if (!Number.isFinite(ms)) return '';
  try {
    return new Date(ms).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

export function resolveAbsoluteAssetUrl(imageUrl: string | undefined, origin: string): string {
  const trimmed = String(imageUrl ?? '').trim();
  if (!trimmed) return `${origin}/assets/pwa-512x512.png`;
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
    return `${origin}${trimmed}`;
  }
  return `${origin}/assets/pwa-512x512.png`;
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url: string): void {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = url;
}

export interface ClientSeoOptions {
  title: string;
  description: string;
  url: string;
  imageUrl?: string;
  ogType?: 'website' | 'article';
  robots?: string;
}

export function updateDocumentSeo(opts: ClientSeoOptions): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const origin = window.location.origin;
  const image = resolveAbsoluteAssetUrl(opts.imageUrl, origin);
  const robots = opts.robots || 'index, follow';

  document.title = opts.title;
  setMetaTag('name', 'description', opts.description);
  setMetaTag('name', 'robots', robots);

  setMetaTag('property', 'og:type', opts.ogType || 'website');
  setMetaTag('property', 'og:title', opts.title);
  setMetaTag('property', 'og:description', opts.description);
  setMetaTag('property', 'og:image', image);
  setMetaTag('property', 'og:url', opts.url);

  setMetaTag('name', 'twitter:title', opts.title);
  setMetaTag('name', 'twitter:description', opts.description);
  setMetaTag('name', 'twitter:image', image);

  setCanonical(opts.url);
}
