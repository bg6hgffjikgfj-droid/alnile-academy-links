import { ArrowUpRight } from 'lucide-react';
import { Lang, SocialLinkItem } from '../types';
import { getSafeLinkHref } from '../utils/security';
import { AppIcon } from './BrandMark';

interface SocialCardProps {
  item: SocialLinkItem;
  lang: Lang;
  clickCount: number;
  onTrackOpen: (id: string) => void;
  onPreviewUnconfigured: (item: SocialLinkItem) => void;
}

export function SocialCard({
  item,
  lang,
  clickCount,
  onTrackOpen,
  onPreviewUnconfigured,
}: SocialCardProps) {
  const safeHref = getSafeLinkHref(item.url, Boolean(item.isEmail));
  const canLaunch = Boolean(item.isConfigured && safeHref);

  const handleOpen = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!canLaunch) {
      e.preventDefault();
      onPreviewUnconfigured(item);
      return;
    }
    onTrackOpen(item.id);
  };

  return (
    <article className="app-card-lift flex flex-col justify-between bg-white rounded-2xl border border-slate-200/90 hover:border-emerald-300 hover:shadow-[0_14px_28px_-18px_rgba(15,23,42,0.25)] p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
            <AppIcon name={item.icon} className="w-5 h-5" />
          </div>
        </div>

        <div className="mt-4 flex items-baseline justify-between gap-2">
          <h3 className="font-display font-semibold text-base text-[#0F172A]">
            {item.name[lang]}
          </h3>
          {clickCount > 0 && (
            <span className="text-xs text-emerald-700 tabular-nums shrink-0">
              {lang === 'ar' ? `${clickCount} زيارة` : `${clickCount} visits`}
            </span>
          )}
        </div>
        <p dir="ltr" className="mt-0.5 text-xs font-mono text-emerald-700 text-start truncate">
          {item.handle}
        </p>
        <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
          {item.description[lang]}
        </p>
      </div>

      <div className="mt-5 pt-3.5 border-t border-slate-100">
        <a
          href={canLaunch && safeHref ? safeHref : '#social'}
          target={!item.isEmail && canLaunch ? '_blank' : undefined}
          rel={!item.isEmail && canLaunch ? 'noopener noreferrer' : undefined}
          onClick={handleOpen}
          className="inline-flex items-center justify-center gap-1.5 w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-[#0F172A] text-slate-900 hover:text-white text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
        >
          <span>
            {item.isEmail
              ? lang === 'ar'
                ? 'إرسال رسالة'
                : 'Send Email'
              : lang === 'ar'
                ? 'زيارة الحساب'
                : 'Visit Link'}
          </span>
          <ArrowUpRight className="w-4 h-4 shrink-0" />
        </a>
      </div>
    </article>
  );
}
