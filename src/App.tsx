/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Heart, Search, X } from 'lucide-react';
import { AppCard } from './components/AppCard';
import { AppDetailModal } from './components/AppDetailModal';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { OfflineBanner, ServiceWorkerUpdateBanner } from './components/PWAInstallButton';
import { SectionHeader } from './components/SectionHeader';
import { SocialCard } from './components/SocialCard';
import {
  APP_LINKS,
  CATEGORIES,
  isDummyPlaceholderUrl,
  SITE_INFO,
  SOCIAL_LINKS,
} from './data/links';
import { AppLinkItem, CategoryId, CategoryMeta, Lang, SocialLinkItem } from './types';
import {
  getSafeLinkHref,
  loadClickCounts,
  loadStringArray,
  saveClickCounts,
  saveStringArray,
} from './utils/security';

type FilterValue = 'all' | 'favorites' | CategoryId;
type SortValue = 'default' | 'popular' | 'alpha';

const FAVORITES_KEY = 'rawabeti_favorites_v1';
const CLICKS_KEY = 'rawabeti_clicks_v1';

export default function App() {
  const [categories, setCategories] = useState<CategoryMeta[]>(() => CATEGORIES);
  const [apps, setApps] = useState<AppLinkItem[]>(() =>
    APP_LINKS.filter((item) => item.status !== 'hidden')
  );
  const [socials, setSocials] = useState<SocialLinkItem[]>(() =>
    SOCIAL_LINKS.filter((item) => item.status !== 'hidden')
  );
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
  const toastTimerRef = useRef<number | null>(null);

  const loadLiveCatalog = useCallback(async () => {
    try {
      const res = await fetch(`/api/public-links?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.categories) && data.categories.length > 0) {
        setCategories(data.categories);
      }
      if (Array.isArray(data?.apps)) {
        const cleanApps = data.apps.filter(
          (item: AppLinkItem) =>
            item &&
            item.status !== 'hidden' &&
            !isDummyPlaceholderUrl(item.url) &&
            !isDummyPlaceholderUrl(item.displayUrl)
        );
        setApps(cleanApps);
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
    } catch {
      // Static fallback (public/links.js) stays active when offline or on pure static hosts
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
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadLiveCatalog();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [loadLiveCatalog]);

  // Sync HTML language & direction
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Dynamic canonical & og:url sync when deployed to any domain
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentUrl = window.location.origin + window.location.pathname;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = currentUrl;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = currentUrl;
  }, []);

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

    showToast(
      lang === 'ar'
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

  const validFavorites = useMemo(
    () => favorites.filter((id) => apps.some((item) => item.id === id)),
    [apps, favorites]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredApps = useMemo(() => {
    const matched = apps.filter((item) => {
      if (activeFilter === 'favorites' && !validFavorites.includes(item.id)) {
        return false;
      }
      if (
        activeFilter !== 'all' &&
        activeFilter !== 'favorites' &&
        activeFilter !== 'social' &&
        item.category !== activeFilter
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
  }, [activeFilter, apps, clickCounts, lang, normalizedQuery, sortBy, validFavorites]);

  const featuredApps = useMemo(() => {
    if (activeFilter !== 'all' || normalizedQuery) return [];
    return filteredApps.filter((item) => Boolean(item.featured));
  }, [activeFilter, filteredApps, normalizedQuery]);

  const socialCategory = useMemo(
    () => categories.find((c) => c.kind === 'social' || c.id === 'social') || null,
    [categories]
  );

  const appCategories = useMemo(
    () => categories.filter((c) => c.kind !== 'social' && c.id !== 'social'),
    [categories]
  );

  const filteredSocials = useMemo(() => {
    if (!socialCategory) return [];
    if (activeFilter !== 'all' && activeFilter !== socialCategory.id) {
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
  }, [activeFilter, normalizedQuery, socialCategory, socials]);

  const visibleAppSections = useMemo(() => {
    if (socialCategory && activeFilter === socialCategory.id) return [];
    const mapped = appCategories
      .filter(
        (cat) =>
          activeFilter === 'all' ||
          activeFilter === 'favorites' ||
          cat.id === activeFilter
      )
      .map((cat) => ({
        category: cat,
        items: filteredApps.filter((a) => a.category === cat.id),
      }));

    if (activeFilter === 'favorites' || normalizedQuery) {
      return mapped.filter((group) => group.items.length > 0);
    }
    return mapped;
  }, [activeFilter, appCategories, filteredApps, normalizedQuery, socialCategory]);

  const totalVisibleMatches =
    visibleAppSections.reduce((acc, g) => acc + g.items.length, 0) +
    filteredSocials.length;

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
        onShare={handleShareSite}
      />

      {waitingWorker && (
        <ServiceWorkerUpdateBanner
          lang={lang}
          onUpdate={handleApplySwUpdate}
          onDismiss={() => setWaitingWorker(null)}
        />
      )}

      <main className="flex-1">
        <Hero
          lang={lang}
          onToggleLang={toggleLang}
          onShare={handleShareSite}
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
            </>
          )}
        </div>
      </main>

      <Footer
        lang={lang}
        categories={categories}
        onToggleLang={toggleLang}
        onShare={handleShareSite}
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
