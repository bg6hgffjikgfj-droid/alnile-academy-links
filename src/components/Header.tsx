import { useState } from 'react';
import { LogOut, Menu, Plus, Share2, X } from 'lucide-react';
import { CategoryMeta, Lang } from '../types';
import { BrandMark } from './BrandMark';

interface HeaderProps {
  lang: Lang;
  categories: CategoryMeta[];
  isAdmin: boolean;
  currentPath?: string;
  onNavigate?: (path: string) => void;
  onShare: () => void;
  onAddLink: () => void;
  onLogout: () => void;
}

export function Header({
  lang,
  categories,
  isAdmin,
  currentPath = '/',
  onNavigate,
  onShare,
  onAddLink,
  onLogout,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isHome = currentPath === '/' || currentPath === '';
  const isArticles = currentPath === '/articles' || currentPath.startsWith('/articles/');

  const handleNavClick = () => {
    setMobileOpen(false);
  };

  const handleRouteClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    setMobileOpen(false);
    if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(path);
  };

  const getSectionHref = (id: string) => (isHome ? `#${id}` : `/#${id}`);

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#0B1120]/90 backdrop-blur-md border-b border-white/10">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href={isHome ? '#top' : '/'}
          onClick={(e) => {
            if (!isHome) handleRouteClick(e, '/');
          }}
          className="inline-flex items-center gap-2.5 text-white font-display font-bold text-lg whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-lg"
        >
          <BrandMark className="w-8 h-8 shrink-0" />
          <span>{lang === 'ar' ? 'روابطي' : 'Rawabeti'}</span>
        </a>

        {/* Zone 2: Concise single-line section nav links */}
        <nav
          aria-label={lang === 'ar' ? 'الأقسام الرئيسية' : 'Main sections'}
          className="hidden md:flex items-center gap-6"
        >
          {categories.map((cat) => (
            <a
              key={cat.id}
              href={getSectionHref(cat.id)}
              className="text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-sm"
            >
              {cat.shortTitle[lang]}
            </a>
          ))}
          <a
            href="/articles"
            onClick={(e) => handleRouteClick(e, '/articles')}
            className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-sm ${
              isArticles
                ? 'text-white border-emerald-400'
                : 'text-slate-300 hover:text-white border-transparent hover:border-emerald-400'
            }`}
          >
            {lang === 'ar' ? 'المقالات' : 'Articles'}
          </a>
        </nav>

        {/* Zone 3: Share action + admin actions when signed in + mobile menu button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onShare}
            className="hidden sm:inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <Share2 className="w-4 h-4" strokeWidth={2} />
            <span>{lang === 'ar' ? 'مشاركة الموقع' : 'Share Site'}</span>
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={onAddLink}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 sm:px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#090E1A] text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Plus className="w-4 h-4 shrink-0" strokeWidth={2.5} />
                <span>{lang === 'ar' ? 'إضافة روابطي' : 'Add Links'}</span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg bg-white/10 hover:bg-rose-600/90 text-slate-100 hover:text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{lang === 'ar' ? 'تسجيل خروج' : 'Logout'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={lang === 'ar' ? 'فتح القائمة' : 'Toggle menu'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#0F172A] border-b border-white/10 shadow-xl">
          <nav
            aria-label={lang === 'ar' ? 'قائمة الهاتف' : 'Mobile navigation'}
            className="max-w-6xl mx-auto px-4 py-4 flex flex-col gap-1"
          >
            {categories.map((cat) => (
              <a
                key={cat.id}
                href={getSectionHref(cat.id)}
                onClick={handleNavClick}
                className="flex items-center justify-between min-h-[44px] px-3 py-2.5 rounded-lg text-base font-medium text-slate-100 hover:bg-white/10 transition-colors"
              >
                <span>{cat.title[lang]}</span>
                <span className="text-xs text-slate-400">{cat.orderLabel[lang]}</span>
              </a>
            ))}
            <a
              href="/articles"
              onClick={(e) => handleRouteClick(e, '/articles')}
              className={`flex items-center justify-between min-h-[44px] px-3 py-2.5 rounded-lg text-base font-medium transition-colors ${
                isArticles
                  ? 'bg-white/15 text-emerald-300'
                  : 'text-slate-100 hover:bg-white/10'
              }`}
            >
              <span>{lang === 'ar' ? 'المقالات' : 'Articles'}</span>
              <span className="text-xs text-slate-400">{lang === 'ar' ? 'جديد' : 'Blog'}</span>
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onShare();
              }}
              className="mt-2 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>{lang === 'ar' ? 'مشاركة الموقع' : 'Share Site'}</span>
            </button>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onAddLink();
                  }}
                  className="mt-2 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#090E1A] text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" strokeWidth={2.5} />
                  <span>{lang === 'ar' ? 'إضافة روابطي' : 'Add Links'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onLogout();
                  }}
                  className="mt-2 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-white/10 hover:bg-rose-600/90 text-slate-100 hover:text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تسجيل خروج' : 'Logout'}</span>
                </button>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
