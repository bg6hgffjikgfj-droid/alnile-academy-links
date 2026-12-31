/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, FileText, Heart, Search, X } from 'lucide-react';
import { AppCard } from './components/AppCard';
import { AppDetailModal } from './components/AppDetailModal';
import { ArticleDetailPage } from './components/ArticleDetailPage';
import { ArticlesListPage } from './components/ArticlesListPage';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { OfflineBanner, ServiceWorkerUpdateBanner } from './components/PWAInstallButton';
import {
  QuickLinkDraft,
  QuickLinkModal,
  QuickLinkModalMode,
} from './components/QuickLinkModal';
import { SectionHeader } from './components/SectionHeader';
import { SocialCard } from './components/SocialCard';
import {
  APP_LINKS,
  CATEGORIES,
  isDummyPlaceholderUrl,
  SITE_INFO,
  SOCIAL_LINKS,
} from './data/links';
import {
  AppLinkItem,
  ArticleItem,
  CategoryId,
  CategoryMeta,
  Lang,
  SocialLinkItem,
} from './types';
import {
  getSafeLinkHref,
  loadClickCounts,
  loadStringArray,
  saveClickCounts,
  saveStringArray,
} from './utils/security';
import { buildArticleExcerpt, formatArticleDate, updateDocumentSeo } from './utils/seo';

type FilterValue = 'all' | 'favorites' | CategoryId;
type SortValue = 'default' | 'popular' | 'alpha';

const FAVORITES_KEY = 'rawabeti_favorites_v1';
const CLICKS_KEY = 'rawabeti_clicks_v1';

const VALID_APP_ACCENTS = new Set<AppLinkItem['accent']>([
  'violet',
  'navy',
  'emerald',
  'indigo',
]);

function normalizeCategoryKey(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function normalizeLocalizedField(
  raw: unknown,
  fallback = ''
): { ar: string; en: string } {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return { ar: trimmed || fallback, en: trimmed || fallback };
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as { ar?: unknown; en?: unknown };
    const ar = typeof obj.ar === 'string' ? obj.ar.trim() : '';
    const en = typeof obj.en === 'string' ? obj.en.trim() : '';
    const resolvedAr = ar || en || fallback;
    const resolvedEn = en || ar || fallback;
    return { ar: resolvedAr, en: resolvedEn };
  }
  return { ar: fallback, en: fallback };
}

function stripUrlForDisplay(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

function normalizeLiveCategories(raw: unknown): CategoryMeta[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (cat): cat is CategoryMeta =>
        Boolean(cat && typeof cat === 'object' && typeof (cat as CategoryMeta).id === 'string' && (cat as CategoryMeta).id.trim())
    )
    .map((cat, idx) => {
      const id = cat.id.trim();
      const title = normalizeLocalizedField(cat.title, id);
      const shortTitle = normalizeLocalizedField(cat.shortTitle, title.ar);
      const description = normalizeLocalizedField(cat.description, '');
      const orderLabel = normalizeLocalizedField(cat.orderLabel, String(idx + 1).padStart(2, '0'));
      return {
        ...cat,
        id,
        title,
        shortTitle,
        description,
        orderLabel,
        accent: cat.accent || 'violet',
        kind: cat.kind === 'social' || normalizeCategoryKey(id) === 'social' ? 'social' : 'apps',
      };
    });
}

function normalizeLiveApps(raw: unknown): AppLinkItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is AppLinkItem => {
      if (!item || typeof item !== 'object') return false;
      if (item.status === 'hidden') return false;
      if (isDummyPlaceholderUrl(item.url) || isDummyPlaceholderUrl(item.displayUrl)) return false;
      return true;
    })
    .map((item, idx) => {
      const safeUrl = typeof item.url === 'string' ? item.url.trim() : '';
      const rawCat = typeof item.category === 'string' ? item.category.trim() : '';
      const catKey = normalizeCategoryKey(rawCat);
      const fallbackCatLabel =
        catKey === 'ads' ? { ar: 'إعلاناتي', en: 'My Ads' } : { ar: 'تطبيقاتي', en: 'My Apps' };
      const name = normalizeLocalizedField(item.name, item.id || `link-${idx + 1}`);
      const description = normalizeLocalizedField(item.description, '');
      const details = normalizeLocalizedField(item.details, description.ar);
      const categoryLabel = normalizeLocalizedField(item.categoryLabel, fallbackCatLabel.ar);
      const displayUrl =
        typeof item.displayUrl === 'string' && item.displayUrl.trim()
          ? item.displayUrl.trim()
          : safeUrl
            ? stripUrlForDisplay(safeUrl)
            : '';
      const accent: AppLinkItem['accent'] = VALID_APP_ACCENTS.has(item.accent)
        ? item.accent
        : catKey === 'ads'
          ? 'emerald'
          : 'violet';
      return {
        ...item,
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `app-${idx + 1}`,
        category: rawCat || 'apps',
        name,
        description,
        details,
        categoryLabel,
        url: safeUrl,
        displayUrl,
        accent,
        icon: item.icon || (catKey === 'ads' ? 'layout' : 'layers'),
        highlights: Array.isArray(item.highlights) ? item.highlights : [],
        featured: Boolean(item.featured),
        isConfigured: item.isConfigured !== false && Boolean(safeUrl),
      };
    });
}

function normalizePathname(raw: string): string {
  const cleaned = (raw || '/').split('?')[0].split('#')[0].replace(/\/+$/, '');
  return cleaned || '/';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? normalizePathname(window.location.pathname) : '/'
  );
  const [categories, setCategories] = useState<CategoryMeta[]>(() => CATEGORIES);
  const [apps, setApps] = useState<AppLinkItem[]>(() =>
    APP_LINKS.filter((item) => item.status !== 'hidden')
  );
  const [socials, setSocials] = useState<SocialLinkItem[]>(() =>
    SOCIAL_LINKS.filter((item) => item.status !== 'hidden')
  );
  const [articles, setArticles] = useState<ArticleItem[]>([]);
  const [articlesLoading, setArticlesLoading] = useState(true);
  const [lang, setLang] = useState<Lang>('ar');
  const [activeFilter, setActiveFilter] = useState<FilterValue>('all');
  const [sortBy, setSortBy] = useState<SortValue>('default');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedApp, setSelectedApp] = useState<AppLinkItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<string[]>(() =>
    typeof window !== 'undefined' ? loadStringArray(FAVORITES_KEY) : []
  );
  const [clickCounts, setClickCounts] = useState<Record<string, number>>(() =>
    typeof window !== 'undefined' ? loadClickCounts(CLICKS_KEY) : {}
  );
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [requiresSetup, setRequiresSetup] = useState(false);
  const [quickMode, setQuickMode] = useState<QuickLinkModalMode>('closed');
  const [editingItem, setEditingItem] = useState<AppLinkItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<AppLinkItem | null>(null);
  const [pendingAction, setPendingAction] = useState<
    | { type: 'add' }
    | { type: 'edit'; item: AppLinkItem }
    | { type: 'delete'; item: AppLinkItem }
    | null
  >(null);
  const [quickSubmitting, setQuickSubmitting] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const checkAdminSession = useCallback(async () => {
    try {
      const res = await fetch('/api/admin-login', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      setIsAdmin(Boolean(data?.authenticated));
      setRequiresSetup(Boolean(data?.requiresSetup));
    } catch {
      // Pure static/offline fallback keeps public catalog working
    }
  }, []);

  const loadLiveCatalog = useCallback(async () => {
    try {
      const res = await fetch(`/api/public-links?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      const nextCategories = normalizeLiveCategories(data?.categories);
      if (nextCategories.length > 0) {
        setCategories(nextCategories);
      }
      if (Array.isArray(data?.apps)) {
        setApps(normalizeLiveApps(data.apps));
      }
      if (Array.isArray(data?.socials)) {
        const cleanSocials = data.socials.filter(
          (item: SocialLinkItem) =>
            item &&
            item.status !== 'hidden' &&
            !isDummyPlaceholderUrl(item.url) &&
            !isDummyPlaceholderUrl(item.handle)
        );
        setSocials(cleanSocials);
      }
      if (Array.isArray(data?.articles)) {
        const cleanArticles = (data.articles as ArticleItem[])
          .filter((item) => item && typeof item.id === 'string' && item.status !== 'hidden')
          .sort((a, b) => {
            const ta = Date.parse(a.createdAt || a.updatedAt || '') || 0;
            const tb = Date.parse(b.createdAt || b.updatedAt || '') || 0;
            return tb - ta;
          });
        setArticles(cleanArticles);
      }
    } catch {
      // Static fallback (public/links.js) stays active when offline or on pure static hosts
    } finally {
      setArticlesLoading(false);
    }
  }, []);

  // Remove any stale legacy dummy app IDs from localStorage
  useEffect(() => {
    const legacyDummyIds = new Set([
      'edu-multiplication',
      'edu-arabic-reader',
      'edu-study-planner',
      'edu-flashcards',
      'game-trivia',
      'game-memory',
      'game-word-puzzle',
      'game-mental-math',
      'kids-coloring',
      'kids-letters',
      'kids-shapes',
      'web-templates',
      'web-image-prep',
      'web-notes',
      'web-bookmarks',
      'social-email',
      'social-github',
      'social-x',
      'social-youtube',
      'social-linkedin',
      'social-telegram',
    ]);
    setFavorites((prev) => {
      const filtered = prev.filter((id) => !legacyDummyIds.has(id));
      if (filtered.length !== prev.length) saveStringArray(FAVORITES_KEY, filtered);
      return filtered;
    });
    setClickCounts((prev) => {
      let changed = false;
      const next: Record<string, number> = {};
      for (const [key, val] of Object.entries(prev)) {
        if (legacyDummyIds.has(key)) {
          changed = true;
        } else {
          next[key] = val;
        }
      }
      if (changed) saveClickCounts(CLICKS_KEY, next);
      return changed ? next : prev;
    });
  }, []);

  useEffect(() => {
    loadLiveCatalog();
    checkAdminSession();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadLiveCatalog();
        checkAdminSession();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [checkAdminSession, loadLiveCatalog]);

  // Sync HTML language & direction
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Sync SPA pathname with browser Back/Forward
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      setCurrentPath(normalizePathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleNavigate = useCallback((path: string) => {
    if (typeof window === 'undefined') return;
    const nextPath = normalizePathname(path);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setCurrentPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const isArticlesListRoute = currentPath === '/articles';
  const articleDetailMatch = currentPath.match(/^\/articles\/([^/]+)$/);
  const activeArticleId = articleDetailMatch
    ? (() => {
        try {
          return decodeURIComponent(articleDetailMatch[1]);
        } catch {
          return articleDetailMatch[1];
        }
      })()
    : null;
  const activeArticle = useMemo(
    () =>
      activeArticleId
        ? articles.find((item) => item.id === activeArticleId) || null
        : null,
    [activeArticleId, articles]
  );

  // Dynamic per-page SEO & Open Graph sync when navigating client-side
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const origin = window.location.origin;

    if (isArticlesListRoute) {
      updateDocumentSeo({
        title: lang === 'ar' ? 'المقالات | روابطي' : 'Articles | Rawabeti',
        description:
          lang === 'ar'
            ? 'اقرأ أحدث المقالات والشروحات المنشورة في منصة روابطي.'
            : 'Read the latest published articles and guides on Rawabeti.',
        url: `${origin}/articles`,
        ogType: 'website',
      });
      return;
    }

    if (activeArticleId) {
      if (activeArticle) {
        updateDocumentSeo({
          title: `${activeArticle.title} | ${lang === 'ar' ? 'روابطي' : 'Rawabeti'}`,
          description:
            activeArticle.description?.trim() ||
            buildArticleExcerpt(activeArticle.content, 155) ||
            activeArticle.title,
          url: `${origin}/articles/${encodeURIComponent(activeArticle.id)}`,
          imageUrl: activeArticle.imageUrl,
          ogType: 'article',
        });
      } else if (!articlesLoading) {
        updateDocumentSeo({
          title: lang === 'ar' ? 'المقال غير موجود | روابطي' : 'Article not found | Rawabeti',
          description:
            lang === 'ar'
              ? 'المقال المطلوب غير متاح أو تم إخفاؤه.'
              : 'The requested article is unavailable or hidden.',
          url: `${origin}${currentPath}`,
          robots: 'noindex, nofollow',
        });
      }
      return;
    }

    updateDocumentSeo({
      title: `${SITE_INFO.brandAr} | جميع تطبيقاتي وروابطي في مكان واحد`,
      description: SITE_INFO.heroDescription[lang],
      url: `${origin}/`,
      ogType: 'website',
    });
  }, [activeArticle, activeArticleId, articlesLoading, currentPath, isArticlesListRoute, lang]);

  // Listen for Service Worker update notifications
  useEffect(() => {
    const onSwUpdate = (event: Event) => {
      const custom = event as CustomEvent<ServiceWorker>;
      if (custom.detail) setWaitingWorker(custom.detail);
    };
    window.addEventListener('rawabeti-sw-update', onSwUpdate);
    return () => window.removeEventListener('rawabeti-sw-update', onSwUpdate);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2600);
  };

  const handleToggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      saveStringArray(FAVORITES_KEY, next);
      showToast(
        exists
          ? lang === 'ar'
            ? 'تمت الإزالة من المفضلة.'
            : 'Removed from favorites.'
          : lang === 'ar'
            ? 'تمت الإضافة إلى المفضلة.'
            : 'Added to favorites.'
      );
      return next;
    });
  };

  const handleTrackOpen = (id: string) => {
    setClickCounts((prev) => {
      const next = { ...prev, [id]: (prev[id] || 0) + 1 };
      saveClickCounts(CLICKS_KEY, next);
      return next;
    });
  };

  const handleShareItem = async (item: AppLinkItem) => {
    const safeUrl = getSafeLinkHref(item.url, false) || window.location.href;
    const shareData = {
      title: item.name[lang],
      text: item.description[lang],
      url: safeUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }

    showToast(
      lang === 'ar'
        ? 'المشاركة المباشرة غير متاحة في هذا المتصفح.'
        : 'Direct sharing is unavailable in this browser.'
    );
  };

  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback below
      }
    }
    if (typeof document === 'undefined') return false;
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', 'true');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  };

  const handleShareSite = async () => {
    const shareUrl = window.location.href;
    const shareData = {
      title: `${SITE_INFO.brandAr} | ${SITE_INFO.brandEn}`,
      text: SITE_INFO.tagline[lang],
      url: shareUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }

    const copied = await copyTextToClipboard(shareUrl);
    showToast(
      copied
        ? lang === 'ar'
          ? 'تم نسخ رابط الموقع.'
          : 'Site URL copied.'
        : lang === 'ar'
          ? 'يمكنك مشاركة رابط الصفحة من شريط المتصفح.'
          : 'You can share the page URL from the address bar.'
    );
  };

  const handlePreviewUnconfiguredSocial = (item: SocialLinkItem) => {
    showToast(
      lang === 'ar'
        ? `رابط (${item.name.ar}) غير مفعّل حالياً.`
        : `Link (${item.name.en}) is not configured yet.`
    );
  };

  const handleApplySwUpdate = () => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      window.location.reload();
    }
  };

  const applySavedCatalog = (data: { categories?: CategoryMeta[]; apps?: AppLinkItem[] }) => {
    const nextCategories = normalizeLiveCategories(data?.categories);
    if (nextCategories.length > 0) {
      setCategories(nextCategories);
    }
    if (Array.isArray(data?.apps)) {
      setApps(normalizeLiveApps(data.apps));
    }
  };

  const openActionModal = (
    action: { type: 'add' } | { type: 'edit'; item: AppLinkItem } | { type: 'delete'; item: AppLinkItem }
  ) => {
    setQuickError(null);
    if (!isAdmin) {
      setPendingAction(action);
      setQuickMode('auth');
      return;
    }
    if (action.type === 'add') {
      setEditingItem(null);
      setDeletingItem(null);
      setQuickMode('form');
    } else if (action.type === 'edit') {
      setEditingItem(action.item);
      setDeletingItem(null);
      setQuickMode('form');
    } else {
      setDeletingItem(action.item);
      setEditingItem(null);
      setQuickMode('delete');
    }
  };

  const handleOpenAddLink = () => openActionModal({ type: 'add' });
  const handleOpenEditLink = (item: AppLinkItem) => openActionModal({ type: 'edit', item });
  const handleOpenDeleteLink = (item: AppLinkItem) => openActionModal({ type: 'delete', item });

  const handleOpenAdminLogin = () => {
    setQuickError(null);
    setPendingAction(null);
    setEditingItem(null);
    setDeletingItem(null);
    setQuickMode('auth');
  };

  const handleAdminLogout = async () => {
    try {
      await fetch('/api/admin-logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'rawabeti-admin',
        },
      });
    } catch {
      // Clear local admin state even if network call fails
    }
    setIsAdmin(false);
    setQuickMode('closed');
    setQuickError(null);
    setPendingAction(null);
    setEditingItem(null);
    setDeletingItem(null);
    showToast(
      lang === 'ar'
        ? 'تم تسجيل الخروج بنجاح.'
        : 'Signed out successfully.'
    );
  };

  const handleCloseQuickModal = () => {
    setQuickMode('closed');
    setQuickError(null);
    setPendingAction(null);
    setEditingItem(null);
    setDeletingItem(null);
  };

  const handleQuickAuthSubmit = async (
    password: string,
    action: 'login' | 'setup'
  ): Promise<boolean> => {
    setQuickSubmitting(true);
    setQuickError(null);
    try {
      const res = await fetch('/api/admin-login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'rawabeti-admin',
        },
        body: JSON.stringify({ action, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setQuickError(
          data?.error ||
            (lang === 'ar' ? 'تعذر تسجيل الدخول.' : 'Could not sign in.')
        );
        return false;
      }
      setIsAdmin(true);
      setRequiresSetup(false);
      const next = pendingAction;
      setPendingAction(null);
      if (!next) {
        setEditingItem(null);
        setDeletingItem(null);
        setQuickMode('closed');
        showToast(
          lang === 'ar'
            ? 'تم تسجيل دخول المدير — يمكنك الآن إضافة روابطك وتعديلها وحذفها.'
            : 'Admin signed in — add, edit, and delete controls are now visible.'
        );
        return true;
      }
      if (next.type === 'edit') {
        setEditingItem(next.item);
        setDeletingItem(null);
        setQuickMode('form');
      } else if (next.type === 'delete') {
        setDeletingItem(next.item);
        setEditingItem(null);
        setQuickMode('delete');
      } else {
        setEditingItem(null);
        setDeletingItem(null);
        setQuickMode('form');
      }
      return true;
    } catch {
      setQuickError(
        lang === 'ar'
          ? 'تعذر الاتصال بالخادم. حاول مرة أخرى.'
          : 'Could not reach the server. Please try again.'
      );
      return false;
    } finally {
      setQuickSubmitting(false);
    }
  };

  const handleQuickSaveLink = async (draft: QuickLinkDraft): Promise<boolean> => {
    setQuickSubmitting(true);
    setQuickError(null);
    try {
      const isEdit = Boolean(draft.id);
      const existing = isEdit ? apps.find((a) => a.id === draft.id) : undefined;
      const payload = {
        entity: 'app',
        app: {
          ...(existing || {}),
          id: draft.id || undefined,
          name: { ar: draft.name, en: draft.name },
          description: { ar: draft.description, en: draft.description },
          details: { ar: draft.description, en: draft.description },
          url: draft.url,
          category: draft.category,
          icon: existing?.icon || (draft.category === 'ads' ? 'layout' : 'layers'),
          status: existing?.status === 'hidden' ? 'hidden' : 'published',
          featured: Boolean(existing?.featured),
          isConfigured: true,
        },
      };

      const res = await fetch('/api/admin-manage-links', {
        method: isEdit ? 'PUT' : 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'rawabeti-admin',
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        setIsAdmin(false);
        setQuickMode('auth');
        setQuickError(
          lang === 'ar'
            ? 'انتهت صلاحية الجلسة. يرجى إدخال كلمة المرور للمتابعة.'
            : 'Session expired. Please sign in again.'
        );
        return false;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setQuickError(
          data?.error || (lang === 'ar' ? 'تعذر حفظ الرابط.' : 'Could not save link.')
        );
        return false;
      }

      applySavedCatalog(data);
      handleCloseQuickModal();
      showToast(
        isEdit
          ? lang === 'ar'
            ? 'تم تعديل الرابط وحفظه.'
            : 'Link updated and saved.'
          : lang === 'ar'
            ? 'تمت إضافة الرابط وحفظه.'
            : 'Link added and saved.'
      );
      return true;
    } catch {
      setQuickError(
        lang === 'ar'
          ? 'حدث خطأ أثناء حفظ الرابط.'
          : 'An error occurred while saving the link.'
      );
      return false;
    } finally {
      setQuickSubmitting(false);
    }
  };

  const handleQuickConfirmDelete = async (id: string): Promise<boolean> => {
    setQuickSubmitting(true);
    setQuickError(null);
    try {
      const res = await fetch('/api/admin-manage-links', {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'rawabeti-admin',
        },
        body: JSON.stringify({ entity: 'app', id }),
      });

      if (res.status === 401) {
        setIsAdmin(false);
        setQuickMode('auth');
        setQuickError(
          lang === 'ar'
            ? 'انتهت صلاحية الجلسة. يرجى إدخال كلمة المرور للمتابعة.'
            : 'Session expired. Please sign in again.'
        );
        return false;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setQuickError(
          data?.error || (lang === 'ar' ? 'تعذر حذف الرابط.' : 'Could not delete link.')
        );
        return false;
      }

      applySavedCatalog(data);
      if (selectedApp?.id === id) setSelectedApp(null);
      handleCloseQuickModal();
      showToast(lang === 'ar' ? 'تم حذف الرابط.' : 'Link deleted.');
      return true;
    } catch {
      setQuickError(
        lang === 'ar'
          ? 'حدث خطأ أثناء حذف الرابط.'
          : 'An error occurred while deleting the link.'
      );
      return false;
    } finally {
      setQuickSubmitting(false);
    }
  };

  const validFavorites = useMemo(
    () => favorites.filter((id) => apps.some((item) => item.id === id)),
    [apps, favorites]
  );

  const socialCategory = useMemo(
    () =>
      categories.find(
        (c) => c.kind === 'social' || normalizeCategoryKey(c.id) === 'social'
      ) || null,
    [categories]
  );

  const appCategories = useMemo(
    () =>
      categories.filter(
        (c) => c.kind !== 'social' && normalizeCategoryKey(c.id) !== 'social'
      ),
    [categories]
  );

  const validAppCategoryKeys = useMemo(
    () => new Set(appCategories.map((c) => normalizeCategoryKey(c.id))),
    [appCategories]
  );

  const primaryAppCategoryKey = appCategories[0]
    ? normalizeCategoryKey(appCategories[0].id)
    : 'apps';

  const resolveAppCategoryKey = useCallback(
    (category: string | undefined): string => {
      const key = normalizeCategoryKey(category);
      if (key && validAppCategoryKeys.has(key)) return key;
      return primaryAppCategoryKey;
    },
    [primaryAppCategoryKey, validAppCategoryKeys]
  );

  const effectiveFilter = useMemo<FilterValue>(() => {
    if (activeFilter === 'all' || activeFilter === 'favorites') return activeFilter;
    const filterKey = normalizeCategoryKey(activeFilter);
    const exists = categories.some((c) => normalizeCategoryKey(c.id) === filterKey);
    return exists ? activeFilter : 'all';
  }, [activeFilter, categories]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredApps = useMemo(() => {
    const filterKey = normalizeCategoryKey(effectiveFilter);
    const socialKey = socialCategory ? normalizeCategoryKey(socialCategory.id) : 'social';
    const matched = apps.filter((item) => {
      if (effectiveFilter === 'favorites' && !validFavorites.includes(item.id)) {
        return false;
      }
      if (
        effectiveFilter !== 'all' &&
        effectiveFilter !== 'favorites' &&
        filterKey !== socialKey &&
        resolveAppCategoryKey(item.category) !== filterKey
      ) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        item.name.ar.toLowerCase().includes(normalizedQuery) ||
        item.name.en.toLowerCase().includes(normalizedQuery) ||
        item.description.ar.toLowerCase().includes(normalizedQuery) ||
        item.description.en.toLowerCase().includes(normalizedQuery) ||
        item.categoryLabel.ar.toLowerCase().includes(normalizedQuery) ||
        item.categoryLabel.en.toLowerCase().includes(normalizedQuery) ||
        (item.englishLabel?.toLowerCase().includes(normalizedQuery) ?? false)
      );
    });

    if (sortBy === 'popular') {
      return [...matched].sort(
        (a, b) => (clickCounts[b.id] || 0) - (clickCounts[a.id] || 0)
      );
    }
    if (sortBy === 'alpha') {
      return [...matched].sort((a, b) =>
        a.name[lang].localeCompare(b.name[lang], lang === 'ar' ? 'ar' : 'en')
      );
    }
    return matched;
  }, [
    apps,
    clickCounts,
    effectiveFilter,
    lang,
    normalizedQuery,
    resolveAppCategoryKey,
    socialCategory,
    sortBy,
    validFavorites,
  ]);

  const featuredApps = useMemo(() => {
    if (effectiveFilter !== 'all' || normalizedQuery) return [];
    return filteredApps.filter((item) => Boolean(item.featured));
  }, [effectiveFilter, filteredApps, normalizedQuery]);

  const filteredSocials = useMemo(() => {
    if (!socialCategory) return [];
    if (
      effectiveFilter !== 'all' &&
      normalizeCategoryKey(effectiveFilter) !== normalizeCategoryKey(socialCategory.id)
    ) {
      return [];
    }
    if (!normalizedQuery) return socials;
    return socials.filter(
      (s) =>
        s.name.ar.toLowerCase().includes(normalizedQuery) ||
        s.name.en.toLowerCase().includes(normalizedQuery) ||
        s.handle.toLowerCase().includes(normalizedQuery) ||
        s.description.ar.toLowerCase().includes(normalizedQuery) ||
        s.description.en.toLowerCase().includes(normalizedQuery)
    );
  }, [effectiveFilter, normalizedQuery, socialCategory, socials]);

  const visibleAppSections = useMemo(() => {
    if (
      socialCategory &&
      normalizeCategoryKey(effectiveFilter) === normalizeCategoryKey(socialCategory.id)
    ) {
      return [];
    }
    const filterKey = normalizeCategoryKey(effectiveFilter);
    const mapped = appCategories
      .filter(
        (cat) =>
          effectiveFilter === 'all' ||
          effectiveFilter === 'favorites' ||
          normalizeCategoryKey(cat.id) === filterKey
      )
      .map((cat) => {
        const catKey = normalizeCategoryKey(cat.id);
        return {
          category: cat,
          items: filteredApps.filter(
            (a) => resolveAppCategoryKey(a.category) === catKey
          ),
        };
      });

    if (effectiveFilter === 'favorites' || normalizedQuery) {
      return mapped.filter((group) => group.items.length > 0);
    }
    return mapped;
  }, [
    appCategories,
    effectiveFilter,
    filteredApps,
    normalizedQuery,
    resolveAppCategoryKey,
    socialCategory,
  ]);

  const filteredArticles = useMemo(() => {
    if (effectiveFilter !== 'all') return [];
    if (!normalizedQuery) return articles;
    return articles.filter((art) => {
      const hay = [art.title, art.description || '', art.content].join(' ').toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [articles, effectiveFilter, normalizedQuery]);

  const totalVisibleMatches =
    visibleAppSections.reduce((acc, g) => acc + g.items.length, 0) +
    filteredSocials.length +
    filteredArticles.length;

  const showNoMatchesCard =
    activeFilter === 'favorites'
      ? totalVisibleMatches === 0
      : Boolean(normalizedQuery) && totalVisibleMatches === 0;

  const toggleLang = () => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));

  const resetFilters = () => {
    setActiveFilter('all');
    setSortBy('default');
    setSearchQuery('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <OfflineBanner lang={lang} />

      <Header
        lang={lang}
        categories={categories}
        isAdmin={isAdmin}
        currentPath={currentPath}
        onNavigate={handleNavigate}
        onShare={handleShareSite}
        onAddLink={handleOpenAddLink}
        onLogout={handleAdminLogout}
      />

      {waitingWorker && (
        <ServiceWorkerUpdateBanner
          lang={lang}
          onUpdate={handleApplySwUpdate}
          onDismiss={() => setWaitingWorker(null)}
        />
      )}

      {isArticlesListRoute ? (
        <main className="flex-1 flex flex-col">
          <ArticlesListPage
            articles={articles}
            loading={articlesLoading}
            lang={lang}
            onNavigate={handleNavigate}
          />
        </main>
      ) : activeArticleId ? (
        <main className="flex-1 flex flex-col">
          <ArticleDetailPage
            article={activeArticle}
            loading={articlesLoading}
            lang={lang}
            onNavigate={handleNavigate}
            onShareArticle={async (art) => {
              const shareUrl = `${window.location.origin}/articles/${encodeURIComponent(art.id)}`;
              if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                try {
                  await navigator.share({
                    title: art.title,
                    text: art.description?.trim() || buildArticleExcerpt(art.content, 140),
                    url: shareUrl,
                  });
                  return;
                } catch (err) {
                  if ((err as DOMException)?.name === 'AbortError') return;
                }
              }
              const copied = await copyTextToClipboard(shareUrl);
              showToast(
                copied
                  ? lang === 'ar'
                    ? 'تم نسخ رابط المقال للمشاركة.'
                    : 'Article link copied to clipboard.'
                  : lang === 'ar'
                    ? 'يمكنك مشاركة رابط المقال من شريط المتصفح.'
                    : 'You can share the article URL from the address bar.'
              );
            }}
          />
        </main>
      ) : (
      <main className="flex-1">
        <Hero
          lang={lang}
          isAdmin={isAdmin}
          onToggleLang={toggleLang}
          onShare={handleShareSite}
          onAddLink={handleOpenAddLink}
          onNavigate={handleNavigate}
          onInstalled={() =>
            showToast(
              lang === 'ar'
                ? 'تم تثبيت روابطي بنجاح.'
                : 'Rawabeti installed successfully.'
            )
          }
          totalApps={apps.length}
          totalCategories={categories.length}
          totalSocials={socials.length}
          favoriteCount={validFavorites.length}
        />

        {/* Interactive Search, Favorites & Category Filter Toolbar */}
        <section
          id="catalog"
          aria-label={lang === 'ar' ? 'البحث والتصفية' : 'Search and filter'}
          className="bg-white border-b border-slate-200/80"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Filter Tabs */}
              <div
                role="tablist"
                aria-label={lang === 'ar' ? 'تصفية حسب القسم' : 'Filter by category'}
                className="flex flex-wrap items-center gap-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeFilter === 'all'}
                  onClick={() => setActiveFilter('all')}
                  className={`min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                    activeFilter === 'all'
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                  }`}
                >
                  {lang === 'ar' ? 'الكل' : 'All'}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeFilter === 'favorites'}
                  onClick={() => setActiveFilter('favorites')}
                  className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                    activeFilter === 'favorites'
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                  }`}
                >
                  <Heart
                    className="w-3.5 h-3.5"
                    fill={activeFilter === 'favorites' ? 'currentColor' : 'none'}
                  />
                  <span>
                    {lang === 'ar' ? 'المفضلة' : 'Favorites'}
                    {validFavorites.length > 0 ? ` (${validFavorites.length})` : ''}
                  </span>
                </button>

                {categories.map((cat) => {
                  const isActive = activeFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveFilter(cat.id)}
                      className={`min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                        isActive
                          ? 'bg-violet-700 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                      }`}
                    >
                      {cat.shortTitle[lang]}
                    </button>
                  );
                })}
              </div>

              {/* Search & Sort Controls */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto shrink-0">
                <select
                  aria-label={lang === 'ar' ? 'ترتيب التطبيقات' : 'Sort apps'}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortValue)}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600 transition-colors cursor-pointer shrink-0"
                >
                  <option value="default">
                    {lang === 'ar' ? 'الترتيب الافتراضي' : 'Default Order'}
                  </option>
                  <option value="popular">
                    {lang === 'ar' ? 'الأكثر فتحاً' : 'Most Opened'}
                  </option>
                  <option value="alpha">
                    {lang === 'ar' ? 'الاسم (أ–ي)' : 'Name (A–Z)'}
                  </option>
                </select>

                <div className="relative w-full sm:w-64 lg:w-64 shrink-0">
                  <Search
                    className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      lang === 'ar' ? 'ابحث عن تطبيق أو رابط...' : 'Search apps or links...'
                    }
                    className="w-full min-h-[44px] ps-10 pe-9 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600 transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label={lang === 'ar' ? 'مسح البحث' : 'Clear search'}
                      className="absolute end-2 top-1/2 -translate-y-1/2 w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Main Sections Container */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-20">
          {showNoMatchesCard ? (
            <div className="py-16 text-center bg-white rounded-2xl border border-slate-200 px-6">
              <h2 className="font-display font-semibold text-xl text-[#0F172A]">
                {activeFilter === 'favorites'
                  ? lang === 'ar'
                    ? 'قائمة المفضلة فارغة حالياً'
                    : 'Your favorites list is empty'
                  : lang === 'ar'
                    ? 'لا توجد نتائج مطابقة'
                    : 'No matching items found'}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {activeFilter === 'favorites'
                  ? lang === 'ar'
                    ? 'اضغط على أيقونة القلب داخل أي بطاقة لحفظها هنا للوصول السريع.'
                    : 'Tap the heart icon on any app card to save it here for quick access.'
                  : lang === 'ar'
                    ? 'جرّب كلمة بحث مختلفة أو اعرض جميع الأقسام.'
                    : 'Try another search term or view all categories.'}
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-600 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {lang === 'ar' ? 'عرض جميع الروابط' : 'Show All Links'}
              </button>
            </div>
          ) : (
            <>
              {/* Featured Apps Section */}
              {featuredApps.length > 0 && (
                <section id="featured" className="scroll-mt-24 space-y-8">
                  <div className="pb-5 border-b border-slate-200/90">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span className="text-amber-700">
                        {lang === 'ar' ? 'مختارات' : 'Spotlight'}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-slate-500 font-normal tabular-nums">
                        {lang === 'ar'
                          ? `${featuredApps.length} روابط`
                          : `${featuredApps.length} links`}
                      </span>
                    </div>

                    <h2 className="mt-1.5 font-display font-bold text-2xl sm:text-3xl text-[#0F172A] tracking-tight">
                      {lang === 'ar' ? 'الروابط المميزة' : 'Featured Links'}
                    </h2>

                    <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                      {lang === 'ar'
                        ? 'أبرز التطبيقات والإعلانات المختارة للوصول السريع.'
                        : 'Highlighted apps and ads hand-picked for quick access.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
                    {featuredApps.map((item) => (
                      <AppCard
                        key={`featured-${item.id}`}
                        item={item}
                        lang={lang}
                        isFavorite={favorites.includes(item.id)}
                        clickCount={clickCounts[item.id] || 0}
                        onToggleFavorite={handleToggleFavorite}
                        onTrackOpen={handleTrackOpen}
                        onOpenDetails={setSelectedApp}
                        onShareItem={handleShareItem}
                        onEdit={isAdmin ? handleOpenEditLink : undefined}
                        onDelete={isAdmin ? handleOpenDeleteLink : undefined}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Dedicated Sections: تطبيقاتي & إعلاناتي */}
              {visibleAppSections.map(({ category, items }) => (
                <section key={category.id} id={category.id} className="scroll-mt-24 space-y-8">
                  <SectionHeader
                    category={category}
                    lang={lang}
                    itemCount={items.length}
                  />
                  {items.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 px-6 py-12 text-center">
                      <p className="text-sm sm:text-base font-medium text-slate-600">
                        {lang === 'ar' ? 'لا توجد روابط بعد' : 'No links yet'}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
                      {items.map((item) => (
                        <AppCard
                          key={item.id}
                          item={item}
                          lang={lang}
                          isFavorite={favorites.includes(item.id)}
                          clickCount={clickCounts[item.id] || 0}
                          onToggleFavorite={handleToggleFavorite}
                          onTrackOpen={handleTrackOpen}
                          onOpenDetails={setSelectedApp}
                          onShareItem={handleShareItem}
                          onEdit={isAdmin ? handleOpenEditLink : undefined}
                          onDelete={isAdmin ? handleOpenDeleteLink : undefined}
                        />
                      ))}
                    </div>
                  )}
                </section>
              ))}

              {/* Optional Personal Links Section (hidden when empty) */}
              {filteredSocials.length > 0 && socialCategory && (
                <section id={socialCategory.id} className="scroll-mt-24 space-y-8">
                  <SectionHeader
                    category={socialCategory}
                    lang={lang}
                    itemCount={filteredSocials.length}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                    {filteredSocials.map((item) => (
                      <SocialCard
                        key={item.id}
                        item={item}
                        lang={lang}
                        clickCount={clickCounts[item.id] || 0}
                        onTrackOpen={handleTrackOpen}
                        onPreviewUnconfigured={handlePreviewUnconfiguredSocial}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Homepage Published Articles Section */}
              {filteredArticles.length > 0 && (
                <section id="articles" className="scroll-mt-24 space-y-8">
                  <div className="pb-5 border-b border-slate-200/90 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <span className="text-violet-700">
                          {lang === 'ar' ? 'المقالات' : 'Articles'}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-slate-500 font-normal tabular-nums">
                          {lang === 'ar'
                            ? `${filteredArticles.length} مقال`
                            : `${filteredArticles.length} articles`}
                        </span>
                      </div>

                      <h2 className="mt-1.5 font-display font-bold text-2xl sm:text-3xl text-[#0F172A] tracking-tight">
                        {lang === 'ar' ? 'المقالات' : 'Articles'}
                      </h2>

                      <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                        {lang === 'ar'
                          ? 'مقالات وشروحات منشورة، اضغط على أي مقال لقراءته كاملاً ومشاركته.'
                          : 'Published articles and guides. Tap any article to read in full and share.'}
                      </p>
                    </div>

                    <a
                      href="/articles"
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        handleNavigate('/articles');
                      }}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-900 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{lang === 'ar' ? 'عرض جميع المقالات' : 'View all articles'}</span>
                      {lang === 'ar' ? (
                        <ArrowLeft className="w-4 h-4" />
                      ) : (
                        <ArrowRight className="w-4 h-4" />
                      )}
                    </a>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                    {filteredArticles.map((article) => {
                      const articleHref = `/articles/${encodeURIComponent(article.id)}`;
                      const summary =
                        article.description?.trim() ||
                        buildArticleExcerpt(article.content, 130);
                      const dateLabel = formatArticleDate(article.createdAt, lang);

                      return (
                        <a
                          key={article.id}
                          href={articleHref}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                            e.preventDefault();
                            handleNavigate(articleHref);
                          }}
                          className="app-card-lift group flex flex-col bg-white rounded-2xl border border-slate-200/90 hover:border-violet-300 hover:shadow-[0_14px_30px_-18px_rgba(15,23,42,0.28)] overflow-hidden p-5 sm:p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2.5">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-violet-700">
                              <FileText className="w-3.5 h-3.5" />
                              <span>{lang === 'ar' ? 'مقال' : 'Article'}</span>
                            </span>
                            {dateLabel && (
                              <time dateTime={article.createdAt} className="tabular-nums">
                                {dateLabel}
                              </time>
                            )}
                          </div>

                          <h3 className="font-display font-bold text-lg text-[#0F172A] group-hover:text-violet-700 transition-colors leading-snug">
                            {article.title}
                          </h3>

                          {summary && (
                            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed line-clamp-3 flex-1">
                              {summary}
                            </p>
                          )}

                          <span className="mt-4 pt-3 border-t border-slate-100 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700">
                            <span>{lang === 'ar' ? 'قراءة المقال' : 'Read Article'}</span>
                            {lang === 'ar' ? (
                              <ArrowLeft className="w-4 h-4" />
                            ) : (
                              <ArrowRight className="w-4 h-4" />
                            )}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </main>
      )}

      <Footer
        lang={lang}
        categories={categories}
        isAdmin={isAdmin}
        currentPath={currentPath}
        onNavigate={handleNavigate}
        onToggleLang={toggleLang}
        onShare={handleShareSite}
        onAdminLoginClick={handleOpenAdminLogin}
        onLogout={handleAdminLogout}
      />

      {/* Quick Details Modal */}
      <AppDetailModal
        item={selectedApp}
        lang={lang}
        isFavorite={selectedApp ? favorites.includes(selectedApp.id) : false}
        clickCount={selectedApp ? clickCounts[selectedApp.id] || 0 : 0}
        onToggleFavorite={handleToggleFavorite}
        onTrackOpen={handleTrackOpen}
        onShareItem={handleShareItem}
        onClose={() => setSelectedApp(null)}
      />

      {/* Quick Add / Edit / Delete Link Modal */}
      <QuickLinkModal
        mode={quickMode}
        lang={lang}
        requiresSetup={requiresSetup}
        editingItem={editingItem}
        deletingItem={deletingItem}
        submitting={quickSubmitting}
        serverError={quickError}
        onClose={handleCloseQuickModal}
        onAuthSubmit={handleQuickAuthSubmit}
        onSaveLink={handleQuickSaveLink}
        onConfirmDelete={handleQuickConfirmDelete}
      />

      {/* Inline Toast Feedback (replaces window.alert) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-50 max-w-[92vw] inline-flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#0F172A] text-white text-sm font-medium shadow-2xl border border-white/15"
        >
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
