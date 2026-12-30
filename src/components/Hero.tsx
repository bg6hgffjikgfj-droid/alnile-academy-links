import { useState } from 'react';
import { ArrowDown, BookOpen, Globe, Plus, Share2 } from 'lucide-react';
import { SITE_INFO } from '../data/links';
import { Lang } from '../types';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';

interface HeroProps {
  lang: Lang;
  isAdmin: boolean;
  onToggleLang: () => void;
  onShare: () => void;
  onAddLink: () => void;
  onNavigate?: (path: string) => void;
  onInstalled: () => void;
  totalApps: number;
  totalCategories: number;
  totalSocials: number;
  favoriteCount: number;
}

export function Hero({
  lang,
  isAdmin,
  onToggleLang,
  onShare,
  onAddLink,
  onNavigate,
  onInstalled,
  totalApps,
  totalCategories,
  totalSocials,
  favoriteCount,
}: HeroProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <section
      id="top"
      className="relative overflow-hidden bg-gradient-to-br from-[#090E1A] via-[#131C3A] to-[#26164F] text-white"
    >
      {/* Subtle architectural grid & soft emerald ambient light */}
      <div className="pointer-events-none absolute inset-0 hero-grid-pattern opacity-80" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -top-32 -end-32 w-[460px] h-[460px] rounded-full bg-violet-600/25 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-40 -start-24 w-[380px] h-[380px] rounded-full bg-emerald-500/18 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-14 lg:pt-20 lg:pb-20">
        {/* Two-column balanced hero split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Text & Primary Actions Column */}
          <div className="lg:col-span-7 flex flex-col justify-center">
            {/* Hero Identity Row: Featured Icon + Site Name + Quiet Language Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
              <div className="inline-flex items-center gap-3.5">
                <BrandMark className="w-14 h-14 shadow-lg shrink-0" />
                <div>
                  <div className="font-display font-bold text-xl sm:text-2xl text-white leading-tight">
                    <span>{SITE_INFO.brandAr}</span>
                    <span className="text-slate-400 font-normal mx-2">|</span>
                    <span dir="ltr" className="inline-block font-semibold text-violet-200">
                      {SITE_INFO.brandEn}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-emerald-300 mt-0.5">
                    {lang === 'ar'
                      ? 'منصة التطبيقات والمشاريع الشخصية'
                      : 'Personal Apps & Links Platform'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleLang}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-100 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <Globe className="w-3.5 h-3.5 text-emerald-300" />
                <span dir="ltr">{lang === 'ar' ? 'English (LTR)' : 'العربية (RTL)'}</span>
              </button>
            </div>

            {/* Main Headline */}
            <h1 className="font-display font-bold text-[clamp(2.15rem,4.4vw,3.5rem)] leading-[1.18] tracking-tight text-white max-w-2xl">
              {SITE_INFO.tagline[lang]}
            </h1>

            {/* Concise Site Description */}
            <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              {SITE_INFO.heroDescription[lang]}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-8 space-y-3.5">
              <div className="flex flex-wrap items-center gap-3.5">
                <a
                  href="#catalog"
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#090E1A] font-semibold text-sm sm:text-base transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span>{lang === 'ar' ? 'استكشاف التطبيقات' : 'Explore Apps'}</span>
                  <ArrowDown className="w-4 h-4" strokeWidth={2.4} />
                </a>

                <a
                  href="/articles"
                  onClick={(e) => {
                    if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                      return;
                    }
                    e.preventDefault();
                    onNavigate('/articles');
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm sm:text-base transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  <BookOpen className="w-4 h-4" strokeWidth={2.2} />
                  <span>{lang === 'ar' ? 'المقالات' : 'Articles'}</span>
                </a>

                <button
                  type="button"
                  onClick={onShare}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-medium text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  <Share2 className="w-4 h-4 text-violet-200" strokeWidth={2} />
                  <span>{lang === 'ar' ? 'مشاركة الموقع' : 'Share Site'}</span>
                </button>

                <PWAInstallButton lang={lang} onInstalled={onInstalled} />
              </div>

              {isAdmin && (
                <div>
                  <button
                    type="button"
                    onClick={onAddLink}
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    <Plus className="w-5 h-5" strokeWidth={2.5} />
                    <span>{lang === 'ar' ? 'إضافة روابطي' : 'Add My Links'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Dominant Focal Visual Column */}
          <div className="lg:col-span-5 flex">
            <div className="relative w-full aspect-[4/3] lg:aspect-auto lg:h-full rounded-2xl overflow-hidden border border-white/15 bg-[#0F172A] shadow-2xl">
              {!imageError ? (
                <img
                  src={SITE_INFO.heroImage}
                  alt={SITE_INFO.heroImageAlt[lang]}
                  referrerPolicy="no-referrer"
                  decoding="async"
                  onError={() => setImageError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#17203A] via-[#2E1065] to-[#064E3B] p-8 text-center">
                  <BrandMark className="w-20 h-20" />
                  <p className="text-sm text-slate-200 max-w-xs">{SITE_INFO.tagline[lang]}</p>
                </div>
              )}
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090E1A]/45 via-transparent to-transparent"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {/* Full-width quiet summary strip below the hero split */}
        <div className="mt-12 pt-8 border-t border-white/12 grid grid-cols-2 md:grid-cols-4 gap-6">
          <div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-white tabular-nums">
              {totalApps}
            </div>
            <div className="text-xs sm:text-sm text-slate-300 mt-1">
              {lang === 'ar' ? 'تطبيق ومشروع منظم' : 'Organized Apps & Tools'}
            </div>
          </div>
          <div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-white tabular-nums">
              {totalCategories}
            </div>
            <div className="text-xs sm:text-sm text-slate-300 mt-1">
              {lang === 'ar' ? 'أقسام رئيسية واضحة' : 'Core Categories'}
            </div>
          </div>
          <div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-white tabular-nums">
              {totalSocials}
            </div>
            <div className="text-xs sm:text-sm text-slate-300 mt-1">
              {lang === 'ar' ? 'قنوات تواصل مباشرة' : 'Direct Contact Links'}
            </div>
          </div>
          <div>
            <div className="font-display font-bold text-2xl sm:text-3xl text-emerald-300 tabular-nums">
              {favoriteCount > 0 ? favoriteCount : '100%'}
            </div>
            <div className="text-xs sm:text-sm text-slate-300 mt-1">
              {favoriteCount > 0
                ? lang === 'ar'
                  ? 'تطبيقات محفوظة في المفضلة'
                  : 'Saved in Favorites'
                : lang === 'ar'
                  ? 'يعمل داخل المتصفح مباشرة'
                  : 'Pure Client-Side Browser'}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
