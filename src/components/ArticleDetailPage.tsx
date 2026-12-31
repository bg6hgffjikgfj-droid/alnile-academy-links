import { useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, FileText, Share2 } from 'lucide-react';
import { ArticleItem, Lang } from '../types';
import { getSafeLinkHref, isSafeImageUrl } from '../utils/security';
import { formatArticleDate } from '../utils/seo';

interface ArticleDetailPageProps {
  article: ArticleItem | null;
  loading: boolean;
  lang: Lang;
  onNavigate: (path: string) => void;
  onShareArticle: (article: ArticleItem) => void;
}

export function ArticleDetailPage({
  article,
  loading,
  lang,
  onNavigate,
  onShareArticle,
}: ArticleDetailPageProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  if (loading) {
    return (
      <div className="flex-1 bg-[#F8FAFC] py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 animate-pulse">
          <div className="h-4 w-36 bg-slate-200 rounded" />
          <div className="h-10 w-4/5 bg-slate-200 rounded" />
          <div className="w-full aspect-[16/9] bg-slate-200 rounded-2xl" />
          <div className="space-y-3 pt-4">
            <div className="h-4 w-full bg-slate-200 rounded" />
            <div className="h-4 w-full bg-slate-200 rounded" />
            <div className="h-4 w-3/4 bg-slate-200 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="flex-1 bg-[#F8FAFC] py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 text-center">
          <FileText className="w-10 h-10 text-slate-400 mx-auto mb-3" strokeWidth={1.6} />
          <h1 className="font-display font-bold text-2xl text-[#0F172A]">
            {lang === 'ar' ? 'المقال غير موجود' : 'Article not found'}
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
            {lang === 'ar'
              ? 'قد يكون هذا المقال قد تم حذفه أو إخفاؤه. يمكنك تصفح جميع المقالات المنشورة من القائمة.'
              : 'This article may have been removed or hidden. Browse all published articles instead.'}
          </p>
          <a
            href="/articles"
            onClick={(e) => handleLinkClick(e, '/articles')}
            className="mt-6 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-violet-700 text-white text-sm font-medium transition-colors"
          >
            <BackIcon className="w-4 h-4" />
            <span>{lang === 'ar' ? 'العودة إلى المقالات' : 'Back to Articles'}</span>
          </a>
        </div>
      </div>
    );
  }

  const safeImage = isSafeImageUrl(article.imageUrl);
  const safeCtaUrl = article.ctaUrl ? getSafeLinkHref(article.ctaUrl, false) : null;
  const ctaLabel =
    article.ctaText?.trim() || (lang === 'ar' ? 'افتح الرابط' : 'Open Link');
  const publishedDate = formatArticleDate(article.createdAt, lang);
  const updatedDate = formatArticleDate(article.updatedAt, lang);
  const showUpdated =
    Boolean(updatedDate && publishedDate && updatedDate !== publishedDate);

  const paragraphs = article.content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  return (
    <div className="flex-1 bg-[#F8FAFC]">
      {/* Dark Compact Editorial Top Band */}
      <div className="bg-gradient-to-br from-[#090E1A] via-[#131C3A] to-[#26164F] text-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 sm:pt-14 sm:pb-16">
          <a
            href="/articles"
            onClick={(e) => handleLinkClick(e, '/articles')}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white transition-colors mb-6"
          >
            <BackIcon className="w-4 h-4" />
            <span>{lang === 'ar' ? 'العودة إلى المقالات' : 'Back to Articles'}</span>
          </a>

          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-emerald-300 mb-3 tabular-nums">
            <span>{lang === 'ar' ? 'مقال' : 'Article'}</span>
            {publishedDate && (
              <>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <time dateTime={article.createdAt}>{publishedDate}</time>
              </>
            )}
            {showUpdated && (
              <>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span className="text-slate-300">
                  {lang === 'ar' ? `آخر تحديث ${updatedDate}` : `Updated ${updatedDate}`}
                </span>
              </>
            )}
          </div>

          <h1 className="font-display font-bold text-2xl sm:text-4xl leading-[1.3] tracking-tight text-white">
            {article.title}
          </h1>

          {article.description?.trim() && (
            <p className="mt-3 text-base sm:text-lg text-slate-200/90 leading-relaxed max-w-2xl">
              {article.description.trim()}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onShareArticle(article)}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-emerald-300" />
              <span>{lang === 'ar' ? 'مشاركة' : 'Share'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Reading Container */}
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 pb-16 sm:pb-20">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          {safeImage && !imgFailed && (
            <div className="w-full aspect-[16/9] bg-slate-100 border-b border-slate-200/80 overflow-hidden">
              <img
                src={safeImage}
                alt={article.title}
                referrerPolicy="no-referrer"
                decoding="async"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="p-6 sm:p-10">
            <div className="space-y-5 text-base sm:text-[17px] leading-[1.95] text-slate-800 max-w-prose">
              {paragraphs.length > 0 ? (
                paragraphs.map((paragraph, idx) => (
                  <p key={idx} className="whitespace-pre-line">
                    {paragraph}
                  </p>
                ))
              ) : (
                <p className="whitespace-pre-line">{article.content}</p>
              )}
            </div>

            {safeCtaUrl && (
              <div className="mt-10 pt-7 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-sm text-slate-600">
                  {lang === 'ar' ? 'رابط مرتبط بهذا المقال:' : 'Related link for this article:'}
                </p>
                <a
                  href={safeCtaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm sm:text-base transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
                >
                  <span>{ctaLabel}</span>
                  <ArrowUpRight className="w-4 h-4 shrink-0" />
                </a>
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 flex items-center justify-between gap-4">
          <a
            href="/articles"
            onClick={(e) => handleLinkClick(e, '/articles')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-violet-700 transition-colors"
          >
            <BackIcon className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تصفح جميع المقالات' : 'Browse all articles'}</span>
          </a>

          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="text-sm font-medium text-slate-500 hover:text-[#0F172A] transition-colors"
          >
            {lang === 'ar' ? 'الصفحة الرئيسية' : 'Home'}
          </a>
        </div>
      </article>
    </div>
  );
}
