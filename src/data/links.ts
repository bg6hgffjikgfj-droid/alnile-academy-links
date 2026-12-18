import { AppLinkItem, CategoryMeta, SocialLinkItem } from '../types';
import { isSafeHttpsUrl, isSafeMailtoUrl, sanitizePlainText } from '../utils/security';

export interface SiteInfo {
  brandAr: string;
  brandEn: string;
  tagline: { ar: string; en: string };
  heroDescription: { ar: string; en: string };
  heroImage: string;
  heroImageAlt: { ar: string; en: string };
  ownerEmail: string;
  copyrightYear: string;
}

interface RawabetiRuntimeData {
  siteInfo?: Partial<SiteInfo>;
  categories?: CategoryMeta[];
  apps?: AppLinkItem[];
  socials?: SocialLinkItem[];
}

declare global {
  interface Window {
    RAWABETI_DATA?: RawabetiRuntimeData;
  }
}

const DEFAULT_SITE_INFO: SiteInfo = {
  brandAr: 'روابطي',
  brandEn: 'My Links',
  tagline: {
    ar: 'كل تطبيقاتي وروابطي في مكان واحد.',
    en: 'All my apps and links in one place.',
  },
  heroDescription: {
    ar: 'منصة عربية خفيفة وسريعة تجمع تطبيقاتي وإعلاناتي في مكان واحد ومنظّم للوصول السريع من الهاتف والكمبيوتر.',
    en: 'A fast, lightweight Arabic hub bringing together my apps and ads in one clean place across mobile and desktop.',
  },
  heroImage: '/src/assets/images/hero_app_hub_1797612771454.jpg',
  heroImageAlt: {
    ar: 'تصميم معماري عصري لمنصة روابطي يعكس تنظيم التطبيقات والروابط الرقمية',
    en: 'Modern architectural composition representing the organized Rawabeti app hub',
  },
  ownerEmail: '',
  copyrightYear: '2026',
};

const DEFAULT_CATEGORIES: CategoryMeta[] = [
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

export const DEFAULT_APPS: AppLinkItem[] = [];

export const DEFAULT_SOCIALS: SocialLinkItem[] = [];

const VALID_ACCENTS: AppLinkItem['accent'][] = ['violet', 'navy', 'emerald', 'indigo'];

function stripProtocolForDisplay(url: string): string {
  return url.replace(/^https:\/\//i, '').replace(/\/$/, '');
}

function sanitizeHighlights(raw: unknown): AppLinkItem['highlights'] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((h): h is { ar?: unknown; en?: unknown } => Boolean(h && typeof h === 'object'))
    .map((h) => {
      const ar = sanitizePlainText(h.ar);
      const en = sanitizePlainText(h.en, ar);
      return { ar: ar || en, en: en || ar };
    })
    .filter((h) => h.ar.length > 0);
}

export function isDummyPlaceholderUrl(raw: unknown): boolean {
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
    return trimmed.startsWith('example.com/') || trimmed === 'example.com';
  }
}

function sanitizeAppList(raw: AppLinkItem[] | undefined): AppLinkItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_APPS;
  return raw
    .filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        typeof item.category === 'string' &&
        !isDummyPlaceholderUrl(item.url) &&
        !isDummyPlaceholderUrl(item.displayUrl)
    )
    .map((item) => {
      const safeUrl = isSafeHttpsUrl(item.url) ? item.url.trim() : '';
      const rawAccent = item.accent;
      const accent: AppLinkItem['accent'] = VALID_ACCENTS.includes(rawAccent)
        ? rawAccent
        : 'violet';
      const fallbackDisplay = safeUrl ? stripProtocolForDisplay(safeUrl) : '';
      const nameAr = sanitizePlainText(item.name?.ar, item.id);
      const nameEn = sanitizePlainText(item.name?.en, nameAr);
      const descAr = sanitizePlainText(item.description?.ar);
      const descEn = sanitizePlainText(item.description?.en, descAr);
      const catAr = sanitizePlainText(item.categoryLabel?.ar, item.category === 'ads' ? 'إعلاناتي' : 'تطبيقاتي');
      const catEn = sanitizePlainText(item.categoryLabel?.en, item.category === 'ads' ? 'My Ads' : 'My Apps');
      return {
        ...item,
        name: { ar: nameAr, en: nameEn },
        englishLabel: item.englishLabel ? sanitizePlainText(item.englishLabel) : undefined,
        description: { ar: descAr, en: descEn },
        details: {
          ar: sanitizePlainText(item.details?.ar, descAr),
          en: sanitizePlainText(item.details?.en, descEn),
        },
        categoryLabel: { ar: catAr, en: catEn },
        displayUrl: sanitizePlainText(item.displayUrl, fallbackDisplay),
        url: safeUrl,
        accent,
        icon: item.icon || 'layers',
        highlights: sanitizeHighlights(item.highlights),
        featured: Boolean(item.featured),
        isConfigured: Boolean(item.isConfigured && safeUrl),
      };
    });
}

function sanitizeSocialList(raw: SocialLinkItem[] | undefined): SocialLinkItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_SOCIALS;
  return raw
    .filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        !isDummyPlaceholderUrl(item.url) &&
        !isDummyPlaceholderUrl(item.handle)
    )
    .map((item) => {
      const isEmail = Boolean(item.isEmail);
      const valid = isEmail ? isSafeMailtoUrl(item.url) : isSafeHttpsUrl(item.url);
      const nameAr = sanitizePlainText(item.name?.ar, item.id);
      const nameEn = sanitizePlainText(item.name?.en, nameAr);
      const handle = sanitizePlainText(item.handle);
      const descAr = sanitizePlainText(item.description?.ar);
      const descEn = sanitizePlainText(item.description?.en, descAr);
      return {
        ...item,
        name: { ar: nameAr, en: nameEn },
        handle,
        description: { ar: descAr, en: descEn },
        displayUrl: sanitizePlainText(item.displayUrl, handle),
        url: valid ? item.url.trim() : '',
        icon: item.icon || 'at-sign',
        isConfigured: Boolean(item.isConfigured && valid),
      };
    });
}

const runtimeData: RawabetiRuntimeData =
  typeof window !== 'undefined' && window.RAWABETI_DATA ? window.RAWABETI_DATA : {};

export const SITE_INFO: SiteInfo = {
  ...DEFAULT_SITE_INFO,
  ...(runtimeData.siteInfo || {}),
};

export const CATEGORIES: CategoryMeta[] =
  Array.isArray(runtimeData.categories) && runtimeData.categories.length > 0
    ? runtimeData.categories
    : DEFAULT_CATEGORIES;

export const APP_LINKS: AppLinkItem[] = sanitizeAppList(runtimeData.apps);

export const SOCIAL_LINKS: SocialLinkItem[] = sanitizeSocialList(runtimeData.socials);
