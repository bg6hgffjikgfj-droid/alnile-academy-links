import { useEffect, useState } from 'react';
import { ArrowUpRight, Heart, Pencil, Share2, Trash2 } from 'lucide-react';
import { AppLinkItem, Lang } from '../types';
import { getSafeLinkHref, isSafeImageUrl } from '../utils/security';
import { AppIcon } from './BrandMark';

interface AppCardProps {
  item: AppLinkItem;
  lang: Lang;
  isFavorite: boolean;
  clickCount: number;
  onToggleFavorite: (id: string) => void;
  onTrackOpen: (id: string) => void;
  onOpenDetails: (item: AppLinkItem) => void;
  onShareItem: (item: AppLinkItem) => void;
  onEdit?: (item: AppLinkItem) => void;
  onDelete?: (item: AppLinkItem) => void;
}

const ACCENT_ICON_STYLES: Record<AppLinkItem['accent'], string> = {
  violet: 'bg-gradient-to-br from-[#5B21B6] to-[#7C3AED] text-white shadow-violet-900/15',
  navy: 'bg-gradient-to-br from-[#0F172A] to-[#1E3A8A] text-white shadow-slate-900/15',
  emerald: 'bg-gradient-to-br from-[#047857] to-[#10B981] text-white shadow-emerald-900/15',
  indigo: 'bg-gradient-to-br from-[#1E1B4B] to-[#4F46E5] text-white shadow-indigo-900/15',
};

export function AppCard({
  item,
  lang,
  isFavorite,
  clickCount,
  onToggleFavorite,
  onTrackOpen,
  onOpenDetails,
  onShareItem,
  onEdit,
  onDelete,
}: AppCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [item.imageUrl]);

  const safeHref = getSafeLinkHref(item.url, false);
  const safeImage = isSafeImageUrl(item.imageUrl);
  const canLaunch = Boolean(item.isConfigured && safeHref);
  const iconStyle = ACCENT_ICON_STYLES[item.accent] || ACCENT_ICON_STYLES.violet;

  const handleOpenClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!canLaunch) {
      e.preventDefault();
      onOpenDetails(item);
      return;
    }
    onTrackOpen(item.id);
  };

  return (
    <article className="app-card-lift group flex flex-col justify-between bg-white rounded-2xl border border-slate-200/90 hover:border-violet-300 hover:shadow-[0_14px_30px_-18px_rgba(15,23,42,0.28)] p-5 sm:p-6">
      <div>
        {/* Top Row: App Icon Tile or Safe Custom Image + Favorite & Share Actions */}
        <div className="flex items-start justify-between gap-3">
          {safeImage && !imgFailed ? (
            <img
              src={safeImage}
              alt={item.name[lang]}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-13 h-13 rounded-xl object-cover border border-slate-200 shadow-sm shrink-0"
            />
          ) : (
            <div
              className={`w-13 h-13 rounded-xl flex items-center justify-center shadow-md shrink-0 ${iconStyle}`}
            >
              <AppIcon name={item.icon} className="w-6 h-6" />
            </div>
          )}

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onToggleFavorite(item.id)}
              aria-pressed={isFavorite}
              aria-label={
                isFavorite
                  ? lang === 'ar'
                    ? `إزالة ${item.name.ar} من المفضلة`
                    : `Remove ${item.name.en} from favorites`
                  : lang === 'ar'
                    ? `إضافة ${item.name.ar} إلى المفضلة`
                    : `Add ${item.name.en} to favorites`
              }
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                isFavorite
                  ? 'text-rose-600 bg-rose-50 hover:bg-rose-100'
                  : 'text-slate-400 hover:text-rose-600 hover:bg-slate-100'
              }`}
            >
              <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              onClick={() => onShareItem(item)}
              aria-label={
                lang === 'ar' ? `مشاركة ${item.name.ar}` : `Share ${item.name.en}`
              }
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-400 hover:text-violet-700 hover:bg-violet-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unboxed Category Metadata + Local Click Count (Zero-Pill discipline) */}
        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-slate-500">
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
          {lang === 'ar' && item.englishLabel && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span dir="ltr" className="text-slate-400 font-normal">
                {item.englishLabel}
              </span>
            </>
          )}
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

        {/* App Title & Optional Description */}
        <h3 className="mt-1.5 font-display font-semibold text-lg text-[#0F172A] leading-snug">
          {item.name[lang]}
        </h3>
        {item.description[lang] && (
          <p className="mt-2 text-sm text-slate-600 leading-relaxed line-clamp-3">
            {item.description[lang]}
          </p>
        )}
      </div>

      {/* Bottom Area: Clean LTR Link Preview + Large Touch-Friendly Actions */}
      <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
        <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200/70 rounded-lg px-3 py-2">
          <span
            dir="ltr"
            className="text-xs font-mono text-slate-600 truncate select-all"
            title={safeHref || item.displayUrl}
          >
            {item.displayUrl}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={canLaunch && safeHref ? safeHref : '#details'}
            target={canLaunch ? '_blank' : undefined}
            rel={canLaunch ? 'noopener noreferrer' : undefined}
            onClick={handleOpenClick}
            className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-violet-700 text-white text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2"
          >
            <span>{lang === 'ar' ? 'فتح التطبيق' : 'Open App'}</span>
            <ArrowUpRight className="w-4 h-4 shrink-0" />
          </a>

          <button
            type="button"
            onClick={() => onOpenDetails(item)}
            className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
          >
            {lang === 'ar' ? 'تفاصيل' : 'Details'}
          </button>
        </div>

        {(onEdit || onDelete) && (
          <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-violet-50 hover:border-violet-300 text-slate-700 hover:text-violet-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تعديل' : 'Edit'}</span>
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(item)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'حذف' : 'Delete'}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
