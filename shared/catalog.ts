export const DEFAULT_ACCENTS = ['violet', 'navy', 'emerald', 'indigo', 'slate'] as const;
export const VALID_ACCENTS: string[] = [...DEFAULT_ACCENTS];
export const VALID_APP_ACCENTS: string[] = ['violet', 'navy', 'emerald', 'indigo'];
export const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;

export const VALID_ICONS: string[] = [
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

export interface LocalizedValue {
  ar: string;
  en: string;
}

export interface CategoryRecord {
  id: string;
  orderLabel: LocalizedValue;
  title: LocalizedValue;
  shortTitle: LocalizedValue;
  description: LocalizedValue;
  accent: string;
  kind: 'apps' | 'social';
  order: number;
}

export interface AppRecord {
  id: string;
  category: string;
  name: LocalizedValue;
  englishLabel?: string;
  description: LocalizedValue;
  details: LocalizedValue;
  categoryLabel: LocalizedValue;
  url: string;
  displayUrl: string;
  imageUrl?: string;
  status: 'published' | 'hidden';
  order: number;
  featured: boolean;
  isConfigured: boolean;
  icon: string;
  accent: string;
  highlights: LocalizedValue[];
}

export interface SocialRecord {
  id: string;
  name: LocalizedValue;
  handle: string;
  description: LocalizedValue;
  url: string;
  displayUrl: string;
  isConfigured: boolean;
  icon: string;
  isEmail: boolean;
  status: 'published' | 'hidden';
  order: number;
}

export interface ArticleRecord {
  id: string;
  title: string;
  imageUrl?: string;
  content: string;
  ctaUrl?: string;
  ctaText?: string;
  status: 'published' | 'hidden';
  createdAt: string;
  updatedAt: string;
}

export interface CatalogData {
  initialized: boolean;
  categories: CategoryRecord[];
  apps: AppRecord[];
  socials: SocialRecord[] | null;
  articles: ArticleRecord[];
  updatedAt: string | null;
}

export const DEFAULT_CATEGORIES: CategoryRecord[] = [
  {
    id: 'apps',
    orderLabel: { ar: 'أولاً', en: '01' },
    title: { ar: 'تطبيقاتي', en: 'My Apps' },
    shortTitle: { ar: 'تطبيقاتي', en: 'My Apps' },
    description: {
      ar: 'روابط تطبيقاتي الحقيقية ومشاريعي المباشرة في مكان واحد.',
      en: 'Direct links to my real apps and live projects in one place.',
    },
    accent: 'violet',
    kind: 'apps',
    order: 0,
  },
  {
    id: 'ads',
    orderLabel: { ar: 'ثانياً', en: '02' },
    title: { ar: 'إعلاناتي', en: 'My Ads' },
    shortTitle: { ar: 'إعلاناتي', en: 'My Ads' },
    description: {
      ar: 'روابط إعلاناتي والعروض المنشورة حالياً.',
      en: 'Links to my current ads and featured promotions.',
    },
    accent: 'emerald',
    kind: 'apps',
    order: 1,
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

export function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function formatOrderLabel(index: number): LocalizedValue {
  return {
    ar: ARABIC_ORDINALS[index] || `قسم ${index + 1}`,
    en: String(index + 1).padStart(2, '0'),
  };
}

export function cleanText(value: unknown, maxLen = 400): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function cleanMultilineText(value: unknown, maxLen = 50000): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function sortArticlesNewestFirst<T extends { createdAt?: string; updatedAt?: string }>(
  articles: T[]
): T[] {
  if (!Array.isArray(articles)) return [];
  return [...articles].sort((a, b) => {
    const timeA = Date.parse(a?.createdAt || a?.updatedAt || '') || 0;
    const timeB = Date.parse(b?.createdAt || b?.updatedAt || '') || 0;
    if (timeB !== timeA) return timeB - timeA;
    const updA = Date.parse(a?.updatedAt || '') || 0;
    const updB = Date.parse(b?.updatedAt || '') || 0;
    return updB - updA;
  });
}

export function isSafeHttps(raw: unknown): boolean {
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

export function isDummyExampleUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return false;
  if (
    trimmed.includes('@example.com') ||
    trimmed === '@username' ||
    trimmed === 'in/username' ||
    trimmed.includes('/username') ||
    trimmed.includes('/@username')
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.hostname === 'example.com' || parsed.hostname === 'www.example.com';
  } catch {
    return trimmed === 'example.com' || trimmed.startsWith('example.com/');
  }
}

export function isSafeMailto(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed);
}

export function cleanImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
    return trimmed.slice(0, 300);
  }
  return isSafeHttps(trimmed) ? trimmed.slice(0, 500) : '';
}

function stripDisplayUrl(url: string): string {
  return url
    .replace(/^mailto:/i, '')
    .replace(/^https:\/\//i, '')
    .replace(/\/$/, '')
    .slice(0, 120);
}

export function sanitizeSeedId(rawId: unknown, fallbackId: string): string {
  if (typeof rawId === 'string' && SAFE_ID_PATTERN.test(rawId.trim())) {
    return rawId.trim();
  }
  return fallbackId;
}

function slugifyCategoryId(raw: string): string {
  const cleaned = cleanText(raw, 40)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (cleaned && SAFE_ID_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return `cat-${randomHex(4)}`;
}

export function sortByOrder<T extends { order?: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));
}

export function reindexCategories(categories: CategoryRecord[]): CategoryRecord[] {
  return sortByOrder(categories).map((cat, idx) => ({
    ...cat,
    order: idx,
    orderLabel: formatOrderLabel(idx),
  }));
}

export function reindexItems<T extends { order?: number }>(items: T[]): T[] {
  return sortByOrder(items).map((item, idx) => ({
    ...item,
    order: idx,
  }));
}

export function validateAndNormalizeCategory(
  input: Record<string, any>,
  existing: CategoryRecord | null = null,
  fallbackOrder = 0,
  takenIds: Set<string> = new Set()
): { category?: CategoryRecord; error?: string } {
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

  const kind: 'apps' | 'social' =
    existing?.kind === 'social' || input?.id === 'social' ? 'social' : 'apps';
  const order =
    typeof input?.order === 'number' && Number.isFinite(input.order)
      ? Math.floor(input.order)
      : existing?.order ?? fallbackOrder;

  let id = existing?.id || slugifyCategoryId(String(input?.id || input?.slug || titleEn));
  if (!existing && takenIds.has(id)) {
    id = `cat-${randomHex(4)}`;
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

export function validateAndNormalizeApp(
  input: Record<string, any>,
  existing: AppRecord | null = null,
  fallbackOrder = 0,
  categories: CategoryRecord[] = DEFAULT_CATEGORIES
): { app?: AppRecord; error?: string } {
  const nameAr = cleanText(input?.name?.ar ?? input?.nameAr, 120);
  if (!nameAr) {
    return { error: 'يرجى إدخال اسم التطبيق.' };
  }

  const nameEn = cleanText(input?.name?.en ?? input?.nameEn, 120) || nameAr;
  const descAr = cleanText(input?.description?.ar ?? input?.descriptionAr, 400);
  const descEn = cleanText(input?.description?.en ?? input?.descriptionEn, 400) || descAr;

  const rawUrl = cleanText(input?.url, 500);
  if (!isSafeHttps(rawUrl)) {
    return { error: 'يجب أن يبدأ رابط التطبيق بـ https:// فقط.' };
  }

  const appCategories = (categories || DEFAULT_CATEGORIES).filter(
    (c) => c && c.id && c.kind !== 'social' && c.id !== 'social'
  );
  const validCategoryIds = new Set(appCategories.map((c) => c.id));
  const fallbackCategory = appCategories[0]?.id || 'apps';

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

  const status: 'published' | 'hidden' = input?.status === 'hidden' ? 'hidden' : 'published';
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

  const highlights: LocalizedValue[] = Array.isArray(input?.highlights)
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
  const id = existing?.id || `app-${randomHex(6)}`;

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

export function validateAndNormalizeSocial(
  input: Record<string, any>,
  existing: SocialRecord | null = null,
  fallbackOrder = 0
): { social?: SocialRecord; error?: string } {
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

  const descAr = cleanText(input?.description?.ar ?? input?.descriptionAr, 300) || nameAr;
  const descEn = cleanText(input?.description?.en ?? input?.descriptionEn, 300) || descAr;
  const handle = cleanText(input?.handle, 120) || stripDisplayUrl(rawUrl);
  const icon = VALID_ICONS.includes(input?.icon)
    ? input.icon
    : existing?.icon && VALID_ICONS.includes(existing.icon)
      ? existing.icon
      : isEmail
        ? 'mail'
        : 'at-sign';
  const status: 'published' | 'hidden' = input?.status === 'hidden' ? 'hidden' : 'published';
  const isConfigured = input?.isConfigured === undefined ? true : Boolean(input.isConfigured);
  const order =
    typeof input?.order === 'number' && Number.isFinite(input.order)
      ? Math.floor(input.order)
      : existing?.order ?? fallbackOrder;
  const id = existing?.id || `social-${randomHex(5)}`;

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

export function validateAndNormalizeArticle(
  input: Record<string, any>,
  existing: ArticleRecord | null = null
): { article?: ArticleRecord; error?: string } {
  const title = cleanText(input?.title, 160);
  if (!title) {
    return { error: 'يرجى إدخال عنوان المقال.' };
  }

  const content = cleanMultilineText(input?.content, 50000);
  if (!content) {
    return { error: 'يرجى إدخال نص المقال.' };
  }

  const rawImageUrl = cleanText(input?.imageUrl, 500);
  const imageUrl = rawImageUrl ? cleanImageUrl(rawImageUrl) : '';
  if (rawImageUrl && !imageUrl) {
    return {
      error: 'رابط صورة المقال يجب أن يبدأ بـ https:// أو يكون مساراً محلياً صحيحاً.',
    };
  }

  const rawCtaUrl = cleanText(input?.ctaUrl, 500);
  if (rawCtaUrl && !isSafeHttps(rawCtaUrl)) {
    return { error: 'رابط الإحالة يجب أن يبدأ بـ https:// فقط.' };
  }
  const ctaUrl = rawCtaUrl || '';

  const rawCtaText = cleanText(input?.ctaText, 80);
  const ctaText = ctaUrl ? rawCtaText || 'افتح الرابط' : rawCtaText;

  const status: 'published' | 'hidden' = input?.status === 'hidden' ? 'hidden' : 'published';
  const now = new Date().toISOString();

  let id = existing?.id;
  if (!id) {
    const requestedId = typeof input?.id === 'string' ? input.id.trim() : '';
    id =
      requestedId && SAFE_ID_PATTERN.test(requestedId)
        ? requestedId
        : `art-${randomHex(5)}`;
  }

  const createdAt =
    typeof existing?.createdAt === 'string' && !Number.isNaN(Date.parse(existing.createdAt))
      ? existing.createdAt
      : typeof input?.createdAt === 'string' && !Number.isNaN(Date.parse(input.createdAt))
        ? input.createdAt
        : now;

  return {
    article: {
      id,
      title,
      imageUrl: imageUrl || undefined,
      content,
      ctaUrl: ctaUrl || undefined,
      ctaText: ctaUrl ? ctaText : ctaText || undefined,
      status,
      createdAt,
      updatedAt: now,
    },
  };
}

export function normalizeStoredCatalog(
  data: Record<string, any> | null,
  legacyApps: Record<string, any>[] | null = null
): CatalogData | null {
  if (data && typeof data === 'object') {
    const rawCats: CategoryRecord[] =
      Array.isArray(data.categories) && data.categories.length > 0
        ? data.categories
        : DEFAULT_CATEGORIES.map((c) => ({ ...c }));

    const legacyDefaultIds = new Set(['educational', 'games', 'kids', 'websites', 'social']);
    const isOnlyLegacyDefaults =
      rawCats.every((c) => c && legacyDefaultIds.has(c.id)) &&
      !rawCats.some((c) => c && (c.id === 'apps' || c.id === 'ads'));

    const categories = reindexCategories(
      isOnlyLegacyDefaults ? DEFAULT_CATEGORIES.map((c) => ({ ...c })) : rawCats
    );

    const apps: AppRecord[] = Array.isArray(data.apps)
      ? reindexItems(
          data.apps
            .filter((a) => a && !isDummyExampleUrl(a.url) && !isDummyExampleUrl(a.displayUrl))
            .map((a) =>
              isOnlyLegacyDefaults && legacyDefaultIds.has(a.category)
                ? {
                    ...a,
                    category: 'apps',
                    categoryLabel: { ar: 'تطبيقاتي', en: 'My Apps' },
                    accent: 'violet',
                  }
                : a
            )
        )
      : [];

    const socials: SocialRecord[] | null = Array.isArray(data.socials)
      ? reindexItems(
          data.socials.filter(
            (s) => s && !isDummyExampleUrl(s.url) && !isDummyExampleUrl(s.handle)
          )
        )
      : null;

    const articles: ArticleRecord[] = Array.isArray(data.articles)
      ? sortArticlesNewestFirst(
          data.articles.filter(
            (art) =>
              art &&
              typeof art === 'object' &&
              typeof art.id === 'string' &&
              SAFE_ID_PATTERN.test(art.id)
          )
        )
      : [];

    return {
      initialized: true,
      categories,
      apps,
      socials,
      articles,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
    };
  }

  if (Array.isArray(legacyApps)) {
    return {
      initialized: true,
      categories: reindexCategories(DEFAULT_CATEGORIES.map((c) => ({ ...c }))),
      apps: reindexItems(
        legacyApps
          .filter((a) => a && !isDummyExampleUrl(a.url) && !isDummyExampleUrl(a.displayUrl))
          .map((a) => ({
            ...(a as AppRecord),
            category: a.category === 'ads' ? 'ads' : 'apps',
            categoryLabel:
              a.category === 'ads'
                ? { ar: 'إعلاناتي', en: 'My Ads' }
                : { ar: 'تطبيقاتي', en: 'My Apps' },
          }))
      ),
      socials: [],
      articles: [],
      updatedAt: new Date().toISOString(),
    };
  }

  return null;
}
