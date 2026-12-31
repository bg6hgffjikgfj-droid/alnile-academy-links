export type Lang = 'ar' | 'en';

export type CategoryId = string;

export type AppStatus = 'published' | 'hidden';

export type AppIconKey =
  | 'calculator'
  | 'book-open'
  | 'calendar'
  | 'layers'
  | 'trophy'
  | 'brain'
  | 'spell-check'
  | 'timer'
  | 'palette'
  | 'languages'
  | 'shapes'
  | 'layout'
  | 'image'
  | 'file-text'
  | 'bookmark'
  | 'github'
  | 'at-sign'
  | 'youtube'
  | 'briefcase'
  | 'send'
  | 'mail';

export interface LocalizedText {
  ar: string;
  en: string;
}

export interface CategoryMeta {
  id: CategoryId;
  orderLabel: LocalizedText;
  title: LocalizedText;
  shortTitle: LocalizedText;
  description: LocalizedText;
  accent: 'violet' | 'navy' | 'emerald' | 'indigo' | 'slate';
  kind?: 'apps' | 'social';
  order?: number;
  coverImage?: string;
  coverAlt?: LocalizedText;
}

export interface AppLinkItem {
  id: string;
  category: CategoryId;
  name: LocalizedText;
  englishLabel?: string;
  description: LocalizedText;
  details: LocalizedText;
  categoryLabel: LocalizedText;
  url: string;
  displayUrl: string;
  /** Optional safe image URL (https:// or local /assets/...) */
  imageUrl?: string;
  /** Visibility status controlled from /admin */
  status?: AppStatus;
  /** Explicit display ordering controlled from /admin */
  order?: number;
  /** Set to true to highlight this app in the Featured Apps section */
  featured?: boolean;
  /** Set to true once you replace the sample URL with your real live URL */
  isConfigured: boolean;
  icon: AppIconKey;
  accent: 'violet' | 'navy' | 'emerald' | 'indigo';
  highlights: LocalizedText[];
}

export interface SocialLinkItem {
  id: string;
  name: LocalizedText;
  handle: string;
  description: LocalizedText;
  url: string;
  displayUrl: string;
  isConfigured: boolean;
  icon: AppIconKey;
  isEmail?: boolean;
  status?: AppStatus;
  order?: number;
}

export interface ArticleItem {
  id: string;
  title: string;
  description?: string;
  imageUrl?: string;
  content: string;
  ctaUrl?: string;
  ctaText?: string;
  status: AppStatus;
  createdAt: string;
  updatedAt: string;
}

