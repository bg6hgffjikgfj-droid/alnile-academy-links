import { ArrowUp, Globe, Share2 } from 'lucide-react';
import { SITE_INFO } from '../data/links';
import { CategoryMeta, Lang } from '../types';
import { BrandMark } from './BrandMark';

interface FooterProps {
  lang: Lang;
  categories: CategoryMeta[];
  isAdmin: boolean;
  currentPath?: string;
  onNavigate?: (path: string) => void;
  onToggleLang: () => void;
  onShare: () => void;
  onAdminLoginClick: () => void;
  onLogout: () => void;
}

export function Footer({
  lang,
  categories,
  isAdmin,
  currentPath = '/',
  onNavigate,
  onToggleLang,
  onShare,
  onAdminLoginClick,
  onLogout,
}: FooterProps) {
  const isHome = currentPath === '/' || currentPath === '';
  const handleRouteClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(path);
  };
  return (
    <footer className="bg-[#090E1A] text-slate-300 border-t border-white/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-white/10">
          {/* Brand Summary */}
          <div className="md:col-span-5">
            <a
              href="#top"
              className="inline-flex items-center gap-3 text-white font-display font-bold text-xl"
            >
              <BrandMark className="w-9 h-9" />
              <span>
                {SITE_INFO.brandAr}
                <span className="text-slate-500 font-normal mx-1.5">|</span>
                <span dir="ltr" className="text-violet-200 font-semibold">
                  {SITE_INFO.brandEn}
                </span>
              </span>
            </a>
            <p className="mt-3 text-sm text-slate-400 leading-relaxed max-w-sm">
              {SITE_INFO.tagline[lang]}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onShare}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5 text-emerald-300" />
                <span>{lang === 'ar' ? 'مشاركة الموقع' : 'Share Site'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleLang}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5 text-violet-300" />
                <span dir="ltr">{lang === 'ar' ? 'English (LTR)' : 'العربية (RTL)'}</span>
              </button>
            </div>
          </div>

          {/* Section Links */}
          <div className="md:col-span-5">
            <h3 className="text-xs font-semibold text-slate-400 mb-3.5">
              {lang === 'ar' ? 'أقسام المنصة' : 'Sections'}
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {categories.map((cat) => (
                <li key={cat.id}>
                  <a
                    href={isHome ? `#${cat.id}` : `/#${cat.id}`}
                    className="text-sm text-slate-300 hover:text-white transition-colors"
                  >
                    {cat.title[lang]}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="/articles"
                  onClick={(e) => handleRouteClick(e, '/articles')}
                  className="text-sm text-slate-300 hover:text-white transition-colors"
                >
                  {lang === 'ar' ? 'المقالات' : 'Articles'}
                </a>
              </li>
            </ul>
          </div>

          {/* Scroll Top */}
          <div className="md:col-span-2 flex md:justify-end items-start">
            <a
              href="#top"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-white/15 text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'للأعلى' : 'Back to top'}</span>
            </a>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            © {SITE_INFO.copyrightYear} {SITE_INFO.brandAr} ({SITE_INFO.brandEn}).{' '}
            {lang === 'ar' ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}
          </p>
          <div className="flex items-center gap-4">
            <p>
              {lang === 'ar'
                ? 'موقع ثابت يعمل بالكامل داخل المتصفح.'
                : 'Static site running entirely in the browser.'}
            </p>
            {isAdmin ? (
              <button
                type="button"
                onClick={onLogout}
                className="text-xs text-rose-300 hover:text-rose-200 underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                {lang === 'ar' ? 'تسجيل خروج' : 'Logout'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onAdminLoginClick}
                className="text-xs text-slate-400 hover:text-white underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                {lang === 'ar' ? 'دخول المدير' : 'Admin Login'}
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
