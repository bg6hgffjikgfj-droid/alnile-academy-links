import { useState } from 'react';
import { Menu, Share2, X } from 'lucide-react';
import { CategoryMeta, Lang } from '../types';
import { BrandMark } from './BrandMark';

interface HeaderProps {
  lang: Lang;
  categories: CategoryMeta[];
  onShare: () => void;
}

export function Header({ lang, categories, onShare }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = () => {
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#0B1120]/90 backdrop-blur-md border-b border-white/10">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 text-white font-display font-bold text-lg whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-lg"
        >
          <BrandMark className="w-8 h-8 shrink-0" />
          <span>{lang === 'ar' ? 'روابطي' : 'Rawabeti'}</span>
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav
          aria-label={lang === 'ar' ? 'الأقسام الرئيسية' : 'Main sections'}
          className="hidden md:flex items-center gap-6"
        >
          {categories.map((cat) => (
            <a
              key={cat.id}
              href={`#${cat.id}`}
              className="text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-sm"
            >
              {cat.shortTitle[lang]}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 primary action + mobile menu button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onShare}
            className="hidden sm:inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <Share2 className="w-4 h-4" strokeWidth={2} />
            <span>{lang === 'ar' ? 'مشاركة الموقع' : 'Share Site'}</span>
          </button>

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
                href={`#${cat.id}`}
                onClick={handleNavClick}
                className="flex items-center justify-between min-h-[44px] px-3 py-2.5 rounded-lg text-base font-medium text-slate-100 hover:bg-white/10 transition-colors"
              >
                <span>{cat.title[lang]}</span>
                <span className="text-xs text-slate-400">{cat.orderLabel[lang]}</span>
              </a>
            ))}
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
          </nav>
        </div>
      )}
    </header>
  );
}
