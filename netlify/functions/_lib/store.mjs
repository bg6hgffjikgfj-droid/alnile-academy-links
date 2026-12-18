import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';

export const BLOBS_STORE_NAME = 'rawabeti-data';
const APPS_KEY = 'apps-catalog-v1';
const ADMIN_AUTH_KEY = 'admin-auth-v1';
const ADMIN_SESSION_SECRET_KEY = 'admin-session-secret-v1';
const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;

const VALID_CATEGORIES = ['educational', 'games', 'kids', 'websites'];
const VALID_ACCENTS = ['violet', 'navy', 'emerald', 'indigo'];
const VALID_ICONS = [
  'calculator',
  'book-open',
  'calendar',
  'layers',
  'trophy',
  'brain',
  'spell-check',
  'timer',
  'palette',
  'languages',
  'shapes',
  'layout',
  'image',
  'file-text',
  'bookmark',
];

const CATEGORY_LABELS = {
  educational: { ar: 'تطبيق تعليمي', en: 'Educational App' },
  games: { ar: 'ألعاب واختبارات', en: 'Game & Quiz' },
  kids: { ar: 'الأطفال والتلوين', en: 'Kids & Coloring' },
  websites: { ar: 'موقع ومشروع', en: 'Web Project' },
};

const CATEGORY_DEFAULT_ACCENT = {
  educational: 'violet',
  games: 'navy',
  kids: 'emerald',
  websites: 'indigo',
};

function cleanText(value, maxLen = 400) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function isSafeHttps(raw) {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function cleanImageUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
    return trimmed.slice(0, 300);
  }
  return isSafeHttps(trimmed) ? trimmed.slice(0, 500) : '';
}

function stripDisplayUrl(url) {
  return url.replace(/^https:\/\//i, '').replace(/\/$/, '').slice(0, 120);
}

/**
 * @param {Record<string, any>} input
 * @param {Record<string, any> | null} [existing]
 * @param {number} [fallbackOrder]
 * @returns {{ app?: Record<string, any>; error?: string }}
 */
export function validateAndNormalizeApp(input, existing = null, fallbackOrder = 0) {
  const nameAr = cleanText(input?.name?.ar ?? input?.nameAr, 120);
  if (!nameAr) {
    return { error: 'يرجى إدخال اسم التطبيق.' };
  }

  const nameEn = cleanText(input?.name?.en ?? input?.nameEn, 120) || nameAr;
  const descAr = cleanText(input?.description?.ar ?? input?.descriptionAr, 400);
  if (!descAr) {
    return { error: 'يرجى إدخال وصف مختصر للتطبيق.' };
  }
  const descEn = cleanText(input?.description?.en ?? input?.descriptionEn, 400) || descAr;

  const rawUrl = cleanText(input?.url, 500);
  if (!isSafeHttps(rawUrl)) {
    return { error: 'يجب أن يبدأ رابط التطبيق بـ https:// فقط.' };
  }

  const category = VALID_CATEGORIES.includes(input?.category)
    ? input.category
    : existing?.category && VALID_CATEGORIES.includes(existing.category)
      ? existing.category
      : 'educational';

  const icon = VALID_ICONS.includes(input?.icon)
    ? input.icon
    : existing?.icon && VALID_ICONS.includes(existing.icon)
      ? existing.icon
      : 'layers';

  const categoryChanged = Boolean(existing && category !== existing.category);

  const accent = VALID_ACCENTS.includes(input?.accent) && !categoryChanged
    ? input.accent
    : CATEGORY_DEFAULT_ACCENT[category] || 'violet';

  const rawImageUrl = cleanText(input?.imageUrl, 500);
  const imageUrl = rawImageUrl ? cleanImageUrl(rawImageUrl) : '';
  if (rawImageUrl && !imageUrl) {
    return { error: 'رابط صورة التطبيق يجب أن يبدأ بـ https:// أو يكون مساراً محلياً صحيحاً.' };
  }

  const status = input?.status === 'hidden' ? 'hidden' : 'published';
  const featured = Boolean(input?.featured);
  const isConfigured = input?.isConfigured === undefined ? true : Boolean(input.isConfigured);
  const order =
    typeof input?.order === 'number' && Number.isFinite(input.order)
      ? Math.floor(input.order)
      : existing?.order ?? fallbackOrder;

  const detailsAr = cleanText(input?.details?.ar ?? input?.detailsAr, 1000) || descAr;
  const detailsEn = cleanText(input?.details?.en ?? input?.detailsEn, 1000) || descEn;
  const catLabelAr =
    (!categoryChanged && cleanText(input?.categoryLabel?.ar ?? input?.categoryLabelAr, 80)) ||
    CATEGORY_LABELS[category].ar;
  const catLabelEn =
    (!categoryChanged && cleanText(input?.categoryLabel?.en ?? input?.categoryLabelEn, 80)) ||
    CATEGORY_LABELS[category].en;

  const highlights = Array.isArray(input?.highlights)
    ? input.highlights
        .filter((h) => h && typeof h === 'object')
        .slice(0, 8)
        .map((h) => {
          const ar = cleanText(h.ar, 120);
          const en = cleanText(h.en, 120) || ar;
          return { ar, en };
        })
        .filter((h) => h.ar.length > 0)
    : existing?.highlights || [];

  const urlChanged = Boolean(existing && rawUrl !== existing.url);
  const id = existing?.id || `app-${crypto.randomBytes(6).toString('hex')}`;

  return {
    app: {
      id,
      category,
      name: { ar: nameAr, en: nameEn },
      englishLabel: cleanText(input?.englishLabel, 80) || (nameEn !== nameAr ? nameEn : undefined),
      description: { ar: descAr, en: descEn },
      details: { ar: detailsAr, en: detailsEn },
      categoryLabel: { ar: catLabelAr, en: catLabelEn },
      url: rawUrl,
      displayUrl: (!urlChanged && cleanText(input?.displayUrl, 120)) || stripDisplayUrl(rawUrl),
      imageUrl: imageUrl || undefined,
      status,
      order,
      featured,
      isConfigured,
      icon,
      accent,
      highlights,
    },
  };
}

export function sortApps(apps) {
  return [...apps].sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));
}

export function getRawabetiStore() {
  return getStore({ name: BLOBS_STORE_NAME, consistency: 'strong' });
}

export async function readAppsFromBlobs() {
  const store = getRawabetiStore();
  const data = await store.get(APPS_KEY, { type: 'json' });
  if (!Array.isArray(data)) return null;
  const cleaned = data.filter((item) => {
    if (!item || typeof item.url !== 'string') return false;
    try {
      const h = new URL(item.url.trim()).hostname.toLowerCase();
      return h !== 'example.com' && h !== 'www.example.com';
    } catch {
      return false;
    }
  });
  return sortApps(cleaned);
}

export async function writeAppsToBlobs(apps) {
  const store = getRawabetiStore();
  const normalized = sortApps(apps).map((item, idx) => ({ ...item, order: idx }));
  await store.setJSON(APPS_KEY, normalized);
  return normalized;
}

export async function readAdminAuthFromBlobs() {
  const store = getRawabetiStore();
  const data = await store.get(ADMIN_AUTH_KEY, { type: 'json' });
  if (!data || typeof data !== 'object') return null;
  return data;
}

export async function writeAdminAuthToBlobs(authObj) {
  const store = getRawabetiStore();
  await store.setJSON(ADMIN_AUTH_KEY, authObj);
}

/**
 * Ensures all Netlify Function isolates share the same HMAC session secret
 * when SESSION_SECRET is not explicitly configured in environment variables.
 * @returns {Promise<string>}
 */
export async function getOrCreateSessionSecretFromBlobs() {
  const store = getRawabetiStore();
  const existing = await store.get(ADMIN_SESSION_SECRET_KEY, { type: 'json' });
  if (existing && typeof existing.secret === 'string' && existing.secret.length >= 32) {
    return existing.secret;
  }
  const secret = crypto.randomBytes(32).toString('hex');
  await store.setJSON(ADMIN_SESSION_SECRET_KEY, {
    secret,
    createdAt: new Date().toISOString(),
  });
  return secret;
}

/**
 * @param {unknown} rawId
 * @param {string} fallbackId
 * @returns {string}
 */
export function sanitizeSeedId(rawId, fallbackId) {
  if (typeof rawId === 'string' && SAFE_ID_PATTERN.test(rawId.trim())) {
    return rawId.trim();
  }
  return fallbackId;
}

export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
