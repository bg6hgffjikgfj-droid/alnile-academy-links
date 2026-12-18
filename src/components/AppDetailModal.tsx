import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, Heart, Share2, X } from 'lucide-react';
import { AppLinkItem, Lang } from '../types';
import { getSafeLinkHref, isSafeImageUrl } from '../utils/security';
import { AppIcon } from './BrandMark';

interface AppDetailModalProps {
  item: AppLinkItem | null;
  lang: Lang;
  isFavorite: boolean;
  clickCount: number;
  onToggleFavorite: (id: string) => void;
  onTrackOpen: (id: string) => void;
  onShareItem: (item: AppLinkItem) => void;
  onClose: () => void;
  onCopyUrl: (url: string, label: string) => Promise<boolean> | boolean;
}

export function AppDetailModal({
  item,
  lang,
  isFavorite,
  clickCount,
  onToggleFavorite,
  onTrackOpen,
  onShareItem,
  onClose,
  onCopyUrl,
}: AppDetailModalProps) {
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setCopied(false);
    setImgFailed(false);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [item?.id]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [item, onClose]);

  if (!item) return null;

  const safeHref = getSafeLinkHref(item.url, false);
  const safeImage = isSafeImageUrl(item.imageUrl);
  const canLaunch = Boolean(item.isConfigured && safeHref);

  const handleCopy = async () => {
    const ok = await onCopyUrl(safeHref || item.displayUrl, item.name[lang]);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#090E1A]/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-6 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3.5">
            {safeImage && !imgFailed ? (
              <img
                src={safeImage}
                alt={item.name[lang]}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0F172A] to-[#5B21B6] text-white flex items-center justify-center shrink-0">
                <AppIcon name={item.icon} className="w-6 h-6" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                {item.featured && (
                  <>
                    <span className="text-amber-700 font-semibold">
                      {lang === 'ar' ? 'مميز' : 'Featured'}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                  </>
                )}
                <span className="text-violet-700">{item.categoryLabel[lang]}</span>
                {clickCount > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-emerald-700 tabular-nums">
                      {lang === 'ar' ? `${clickCount} فتح` : `${clickCount} opens`}
                    </span>
                  </>
                )}
              </div>
              <h3
                id="app-modal-title"
                className="font-display font-bold text-xl text-[#0F172A]"
              >
                {item.name[lang]}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
            {item.details[lang]}
          </p>

          {item.highlights.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2.5">
                {lang === 'ar' ? 'أبرز المزايا' : 'Key Highlights'}
              </h4>
              <ul className="space-y-2">
                {item.highlights.map((h, idx) => (
                  <li
                    key={idx}
                    className="flex items-center gap-2.5 text-sm text-slate-700"
                  >
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{h[lang]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* URL Preview & Copy */}
          <div>
            <h4 className="text-xs font-semibold text-slate-500 mb-2">
              {lang === 'ar' ? 'رابط التطبيق (HTTPS فقط)' : 'App URL (HTTPS only)'}
            </h4>
            <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
              <span
                dir="ltr"
                className="text-xs sm:text-sm font-mono text-slate-700 truncate select-all"
              >
                {safeHref || item.displayUrl}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg bg-white border border-slate-200 hover:border-violet-300 text-xs font-medium text-slate-700 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">{lang === 'ar' ? 'تم النسخ' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'نسخ' : 'Copy'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Transparent note for unconfigured placeholder links */}
          {!canLaunch && (
            <div className="rounded-xl bg-violet-50 border border-violet-200/70 p-4 text-xs sm:text-sm text-violet-950 leading-relaxed">
              {lang === 'ar' ? (
                <>
                  هذا الرابط تجريبي حالياً أو غير مفعّل. ضع رابط تطبيقك الفعلي (يبدأ بـ{' '}
                  <code dir="ltr" className="font-mono text-violet-800 bg-white/80 px-1.5 py-0.5 rounded">
                    https://
                  </code>
                  ) داخل ملف{' '}
                  <code dir="ltr" className="font-mono text-violet-800 bg-white/80 px-1.5 py-0.5 rounded">
                    links.js
                  </code>{' '}
                  وغيّر{' '}
                  <code dir="ltr" className="font-mono text-violet-800 bg-white/80 px-1.5 py-0.5 rounded">
                    isConfigured: true
                  </code>{' '}
                  ليفتح مباشرة في تبويب جديد.
                </>
              ) : (
                <>
                  This link is currently a sample placeholder. Add your live{' '}
                  <code dir="ltr" className="font-mono text-violet-800 bg-white/80 px-1.5 py-0.5 rounded">
                    https://
                  </code>{' '}
                  URL inside{' '}
                  <code dir="ltr" className="font-mono text-violet-800 bg-white/80 px-1.5 py-0.5 rounded">
                    links.js
                  </code>{' '}
                  and set{' '}
                  <code dir="ltr" className="font-mono text-violet-800 bg-white/80 px-1.5 py-0.5 rounded">
                    isConfigured: true
                  </code>{' '}
                  to launch it directly in a new tab.
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-5 pt-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(item.id)}
              aria-pressed={isFavorite}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                isFavorite
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
              <span>{isFavorite ? (lang === 'ar' ? 'في المفضلة' : 'Saved') : (lang === 'ar' ? 'مفضلة' : 'Save')}</span>
            </button>

            <button
              type="button"
              onClick={() => onShareItem(item)}
              aria-label={lang === 'ar' ? 'مشاركة التطبيق' : 'Share app'}
              className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {canLaunch && safeHref ? (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onTrackOpen(item.id)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-600 text-white text-sm font-medium transition-colors whitespace-nowrap"
              >
                <span>{lang === 'ar' ? 'فتح التطبيق الآن' : 'Launch App'}</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            ) : (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-violet-700 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-4 h-4" />
                <span>{lang === 'ar' ? 'نسخ الرابط' : 'Copy URL'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
