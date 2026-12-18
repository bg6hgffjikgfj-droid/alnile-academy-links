import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';

export const BLOBS_STORE_NAME = 'rawabeti-data';
const CATALOG_KEY = 'catalog-v2';
const LEGACY_APPS_KEY = 'apps-catalog-v1';
const ADMIN_AUTH_KEY = 'admin-auth-v1';
const ADMIN_SESSION_SECRET_KEY = 'admin-session-secret-v1';
const LOGIN_ATTEMPTS_KEY = 'login-attempts-v1';

const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;

export const VALID_ACCENTS = ['violet', 'navy', 'emerald', 'indigo', 'slate'];
export const VALID_APP_ACCENTS = ['violet', 'navy', 'emerald', 'indigo'];
export const VALID_ICONS = [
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
  'github',
  'at-sign',
  'youtube',
  'briefcase',
  'send',
  'mail',
];

export const DEFAULT_CATEGORIES = [
  {
    id: 'educational',
    orderLabel: { ar: 'أولاً', en: '01' },
    title: { ar: 'التطبيقات التعليمية', en: 'Educational Apps' },
    shortTitle: { ar: 'التعليمية', en: 'Education' },
    description: {
      ar: 'أدوات وتطبيقات تفاعلية مصممة لتبسيط المفاهيم الدراسية ودعم التعلم الذاتي للطلاب والمعلمين.',
      en: 'Interactive tools designed to simplify school concepts and support self-paced learning.',
    },
    accent: 'violet',
    kind: 'apps',
    order: 0,
  },
  {
    id: 'games',
    orderLabel: { ar: 'ثانياً', en: '02' },
    title: { ar: 'الألعاب والاختبارات', en: 'Games & Quizzes' },
    shortTitle: { ar: 'الألعاب والاختبارات', en: 'Games' },
    description: {
      ar: 'اختبارات معرفية وألعاب تفكير خفيفة تنشّط الذاكرة والتركيز وتعمل مباشرة من المتصفح.',
      en: 'Lightweight trivia quizzes and thinking games that boost focus and run directly in the browser.',
    },
    accent: 'navy',
    kind: 'apps',
    order: 1,
  },
  {
    id: 'kids',
    orderLabel: { ar: 'ثالثاً', en: '03' },
    title: { ar: 'تطبيقات الأطفال والتلوين', en: 'Kids & Coloring Apps' },
    shortTitle: { ar: 'الأطفال والتلوين', en: 'Kids' },
    description: {
      ar: 'مساحات إبداعية آمنة وبسيطة تساعد الصغار على تعلم الحروف والألوان والرسم باللمس.',
      en: 'Safe, simple creative spaces helping young learners explore letters, colors, and touch drawing.',
    },
    accent: 'emerald',
    kind: 'apps',
    order: 2,
  },
  {
    id: 'websites',
    orderLabel: { ar: 'رابعاً', en: '04' },
    title: { ar: 'المواقع والمشاريع', en: 'Websites & Projects' },
    shortTitle: { ar: 'المشاريع', en: 'Projects' },
    description: {
      ar: 'مواقع ويب وأدوات متصفح يومية مبنية لتكون سريعة، سهلة الاستخدام، وخالية من التعقيد.',
      en: 'Everyday web utilities and websites built to be fast, practical, and clutter-free.',
    },
    accent: 'indigo',
    kind: 'apps',
    order: 3,
  },
  {
    id: 'social',
    orderLabel: { ar: 'خامساً', en: '05' },
    title: { ar: 'الروابط الشخصية والتواصل', en: 'Personal Links & Contact' },
    shortTitle: { ar: 'التواصل', en: 'Contact' },
    description: {
      ar: 'تابع آخر الإصدارات والأعمال الجديدة أو تواصل معي مباشرة للاقتراحات والتعاون.',
      en: 'Follow the latest releases and projects or get in touch directly for feedback and collaboration.',
    },
    accent: 'slate',
    kind: 'social',
    order: 4,
  },
];

const ARABIC_ORDINALS = [
  'أولاً',
  'ثانياً',
  'ثالثاً',
  'رابعاً',
  'خامساً',
  'سادساً',
  'سابعاً',
  'ثامناً',
  'تاسعاً',
  'عاشراً',
];

function formatOrderLabel(index) {
  return {
    ar: ARABIC_ORDINALS[index] || `قسم ${index + 1}`,
    en: String(index + 1).padStart(2, '0'),
  };
}

export function cleanText(value, maxLen = 400) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function isSafeHttps(raw) {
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

export function isSafeMailto(raw) {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed)) return false;
  return true;
}

export function cleanImageUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
    return trimmed.slice(0, 300);
  }
  return isSafeHttps(trimmed) ? trimmed.slice(0, 500) : '';
}

function stripDisplayUrl(url) {
  return url
    .replace(/^mailto:/i, '')
    .replace(/^https:\/\//i, '')
    .replace(/\/$/, '')
    .slice(0, 120);
}

export function sanitizeSeedId(rawId, fallbackId) {
  if (typeof rawId === 'string' && SAFE_ID_PATTERN.test(rawId.trim())) {
    return rawId.trim();
  }
  return fallbackId;
}

function slugifyCategoryId(raw) {
  const cleaned = cleanText(raw, 40)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (cleaned && SAFE_ID_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return `cat-${crypto.randomBytes(4).toString('hex')}`;
}

export function sortByOrder(items) {
  return [...items].sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));
}

function reindexCategories(categories) {
  return sortByOrder(categories).map((cat, idx) => ({
    ...cat,
    order: idx,
    orderLabel: formatOrderLabel(idx),
  }));
}

function reindexItems(items) {
  return sortByOrder(items).map((item, idx) => ({
    ...item,
    order: idx,
  }));
}

/**
 * @param {Record<string, any>} input
 * @param {Record<string, any> | null} [existing]
 * @param {number} [fallbackOrder]
 * @param {Set<string>} [takenIds]
 * @returns {{ category?: Record<string, any>; error?: string }}
 */
export function validateAndNormalizeCategory(
  input,
  existing = null,
  fallbackOrder = 0,
  takenIds = new Set()
) {
  const titleAr = cleanText(input?.title?.ar ?? input?.titleAr, 80);
  if (!titleAr) {
    return { error: 'يرجى إدخال اسم القسم بالعربية.' };
  }
  const titleEn = cleanText(input?.title?.en ?? input?.titleEn, 80) || titleAr;
  const shortAr = cleanText(input?.shortTitle?.ar ?? input?.shortTitleAr, 40) || titleAr;
  const shortEn = cleanText(input?.shortTitle?.en ?? input?.shortTitleEn, 40) || titleEn;
  const descAr =
    cleanText(input?.description?.ar ?? input?.descriptionAr, 300) ||
    `مجموعة منتقاة من الروابط والتطبيقات ضمن قسم ${titleAr}.`;
  const descEn = cleanText(input?.description?.en ?? input?.descriptionEn, 300) || descAr;

  const accent = VALID_ACCENTS.includes(input?.accent)
    ? input.accent
    : existing?.accent && VALID_ACCENTS.includes(existing.accent)
      ? existing.accent
      : 'violet';

  const kind = existing?.kind === 'social' || input?.id === 'social' ? 'social' : 'apps';
  const order =
    typeof input?.order === 'number' && Number.isFinite(input.order)
      ? Math.floor(input.order)
      : existing?.order ?? fallbackOrder;

  let id = existing?.id || slugifyCategoryId(input?.id || input?.slug || titleEn);
  if (!existing && takenIds.has(id)) {
    id = `cat-${crypto.randomBytes(4).toString('hex')}`;
  }

  return {
    category: {
      id,
      orderLabel: formatOrderLabel(order),
      title: { ar: titleAr, en: titleEn },
      shortTitle: { ar: shortAr, en: shortEn },
      description: { ar: descAr, en: descEn },
      accent,
      kind,
      order,
    },
  };
}

/**
 * @param {Record<string, any>} input
 * @param {Record<string, any> | null} [existing]
 * @param {number} [fallbackOrder]
 * @param {Array<Record<string, any>>} [categories]
 * @returns {{ app?: Record<string, any>; error?: string }}
 */
export function validateAndNormalizeApp(
  input,
  existing = null,
  fallbackOrder = 0,
  categories = DEFAULT_CATEGORIES
) {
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

  const appCategories = (categories || DEFAULT_CATEGORIES).filter(
    (c) => c && c.id && c.kind !== 'social' && c.id !== 'social'
  );
  const validCategoryIds = new Set(appCategories.map((c) => c.id));
  const fallbackCategory = appCategories[0]?.id || 'educational';

  const requestedCat = cleanText(input?.category, 80);
  const category = validCategoryIds.has(requestedCat)
    ? requestedCat
    : existing?.category && validCategoryIds.has(existing.category)
      ? existing.category
      : fallbackCategory;

  const categoryMeta = appCategories.find((c) => c.id === category);
  const categoryChanged = Boolean(existing && category !== existing.category);

  const icon = VALID_ICONS.includes(input?.icon)
    ? input.icon
    : existing?.icon && VALID_ICONS.includes(existing.icon)
      ? existing.icon
      : 'layers';

  const defaultAccent =
    categoryMeta && VALID_APP_ACCENTS.includes(categoryMeta.accent)
      ? categoryMeta.accent
      : 'violet';
  const accent =
    VALID_APP_ACCENTS.includes(input?.accent) && !categoryChanged
      ? input.accent
      : defaultAccent;

  const rawImageUrl = cleanText(input?.imageUrl, 500);
  const imageUrl = rawImageUrl ? cleanImageUrl(rawImageUrl) : '';
  if (rawImageUrl && !imageUrl) {
    return {
      error: 'رابط صورة التطبيق يجب أن يبدأ بـ https:// أو يكون مساراً محلياً صحيحاً.',
    };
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
    categoryMeta?.title?.ar ||
    category;
  const catLabelEn =
    (!categoryChanged && cleanText(input?.categoryLabel?.en ?? input?.categoryLabelEn, 80)) ||
    categoryMeta?.title?.en ||
    catLabelAr;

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
      englishLabel:
        cleanText(input?.englishLabel, 80) || (nameEn !== nameAr ? nameEn : undefined),
      description: { ar: descAr, en: descEn },
      details: { ar: detailsAr, en: detailsEn },
      categoryLabel: { ar: catLabelAr, en: catLabelEn },
      url: rawUrl,
      displayUrl:
        (!urlChanged && cleanText(input?.displayUrl, 120)) || stripDisplayUrl(rawUrl),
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

/**
 * @param {Record<string, any>} input
 * @param {Record<string, any> | null} [existing]
 * @param {number} [fallbackOrder]
 * @returns {{ social?: Record<string, any>; error?: string }}
 */
export function validateAndNormalizeSocial(input, existing = null, fallbackOrder = 0) {
  const nameAr = cleanText(input?.name?.ar ?? input?.nameAr, 80);
  if (!nameAr) {
    return { error: 'يرجى إدخال اسم الرابط أو المنصة.' };
  }
  const nameEn = cleanText(input?.name?.en ?? input?.nameEn, 80) || nameAr;
  const isEmail = Boolean(input?.isEmail);
  let rawUrl = cleanText(input?.url, 500);
  if (isEmail && rawUrl && !rawUrl.toLowerCase().startsWith('mailto:') && rawUrl.includes('@')) {
    rawUrl = `mailto:${rawUrl}`;
  }

  if (isEmail) {
    if (!isSafeMailto(rawUrl)) {
      return { error: 'يرجى إدخال بريد إلكتروني صحيح.' };
    }
  } else if (!isSafeHttps(rawUrl)) {
    return { error: 'يجب أن يبدأ الرابط الشخصي بـ https:// فقط.' };
  }

  const descAr =
    cleanText(input?.description?.ar ?? input?.descriptionAr, 300) || nameAr;
  const descEn = cleanText(input?.description?.en ?? input?.descriptionEn, 300) || descAr;
  const handle = cleanText(input?.handle, 120) || stripDisplayUrl(rawUrl);
  const icon = VALID_ICONS.includes(input?.icon)
    ? input.icon
    : existing?.icon && VALID_ICONS.includes(existing.icon)
      ? existing.icon
      : isEmail
        ? 'mail'
        : 'at-sign';
  const status = input?.status === 'hidden' ? 'hidden' : 'published';
  const isConfigured = input?.isConfigured === undefined ? true : Boolean(input.isConfigured);
  const order =
    typeof input?.order === 'number' && Number.isFinite(input.order)
      ? Math.floor(input.order)
      : existing?.order ?? fallbackOrder;
  const id = existing?.id || `social-${crypto.randomBytes(5).toString('hex')}`;

  return {
    social: {
      id,
      name: { ar: nameAr, en: nameEn },
      handle,
      description: { ar: descAr, en: descEn },
      url: rawUrl,
      displayUrl: cleanText(input?.displayUrl, 120) || stripDisplayUrl(rawUrl),
      isConfigured,
      icon,
      isEmail,
      status,
      order,
    },
  };
}

export function getRawabetiStore() {
  return getStore({ name: BLOBS_STORE_NAME, consistency: 'strong' });
}

export async function readCatalogFromBlobs() {
  const store = getRawabetiStore();
  const data = await store.get(CATALOG_KEY, { type: 'json' });
  if (data && typeof data === 'object') {
    const categories =
      Array.isArray(data.categories) && data.categories.length > 0
        ? reindexCategories(data.categories)
        : reindexCategories(DEFAULT_CATEGORIES);
    const apps = Array.isArray(data.apps) ? reindexItems(data.apps) : [];
    const socials = Array.isArray(data.socials) ? reindexItems(data.socials) : null;
    return {
      initialized: true,
      categories,
      apps,
      socials,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
    };
  }

  // Seamless migration fallback if legacy apps-catalog-v1 already exists
  const legacyApps = await store.get(LEGACY_APPS_KEY, { type: 'json' });
  if (Array.isArray(legacyApps)) {
    return {
      initialized: true,
      categories: reindexCategories(DEFAULT_CATEGORIES),
      apps: reindexItems(legacyApps),
      socials: null,
      updatedAt: new Date().toISOString(),
    };
  }

  return null;
}

export async function writeCatalogToBlobs(catalog) {
  const store = getRawabetiStore();
  const normalized = {
    categories: reindexCategories(
      Array.isArray(catalog?.categories) && catalog.categories.length > 0
        ? catalog.categories
        : DEFAULT_CATEGORIES
    ),
    apps: reindexItems(Array.isArray(catalog?.apps) ? catalog.apps : []),
    socials: Array.isArray(catalog?.socials) ? reindexItems(catalog.socials) : null,
    updatedAt: new Date().toISOString(),
  };
  await store.setJSON(CATALOG_KEY, normalized);
  // Keep legacy key synced so older endpoints stay consistent
  await store.setJSON(LEGACY_APPS_KEY, normalized.apps);
  return { initialized: true, ...normalized };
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

export async function readLoginAttemptsFromBlobs() {
  const store = getRawabetiStore();
  const data = await store.get(LOGIN_ATTEMPTS_KEY, { type: 'json' });
  return data && typeof data === 'object' ? data : {};
}

export async function writeLoginAttemptsToBlobs(attemptsMap) {
  const store = getRawabetiStore();
  // Prune stale entries older than 1 hour to keep blob compact
  const cutoff = Date.now() - 60 * 60 * 1000;
  const pruned = {};
  for (const [k, v] of Object.entries(attemptsMap || {})) {
    if (v && typeof v === 'object') {
      const last = Number(v.lockedUntil || v.lastAttempt || 0);
      if (last > cutoff) pruned[k] = v;
    }
  }
  await store.setJSON(LOGIN_ATTEMPTS_KEY, pruned);
}

export function jsonResponse(body, status = 200, extraHeaders = {}) {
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
