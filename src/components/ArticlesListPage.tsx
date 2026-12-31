import { useState } from 'react';
import { ArrowLeft, ArrowRight, FileText } from 'lucide-react';
import { ArticleItem, Lang } from '../types';
import { isSafeImageUrl } from '../utils/security';
import { buildArticleExcerpt, formatArticleDate } from '../utils/seo';

interface ArticlesListPageProps {
  articles: ArticleItem[];
  loading: boolean;
  lang: Lang;
  onNavigate: (path: string) => void;
}

function ArticleCardImage({ title, imageUrl }: { title: string; imageUrl?: string }) {
  const [failed, setFailed] = useState(false);
  const safeSrc = isSafeImageUrl(imageUrl);

  if (!safeSrc || failed) {
    return (
      <div className="w-full aspect-[16/10] bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#312E81] flex flex-col items-center justify-center gap-2 text-white/80 p-6">
        <FileText className="w-9 h-9 text-emerald-300/90" strokeWidth={1.6} />
        <span className="text-xs font-medium text-slate-200/90 text-center line-clamp-2 max-w-[85%]">
          {title}
        </span>
      </div>
    );
  }

  return (
    <div className="w-full aspect-[16/10] bg-slate-100 overflow-hidden">
      <img
        src={safeSrc}
        alt={title}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
    </div>
  );
}

export function ArticlesListPage({
  articles,
  loading,
  lang,
  onNavigate,
}: ArticlesListPageProps) {
  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const ReadMoreIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F8FAFC]">
      {/* Editorial Hero Header */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#090E1A] via-[#131C3A] to-[#26164F] text-white">
        <div className="pointer-events-none absolute inset-0 hero-grid-pattern opacity-70" aria-hidden="true" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white transition-colors mb-6"
          >
            <BackIcon className="w-4 h-4" />
            <span>{lang === 'ar' ? 'العودة إلى الرئيسية' : 'Back to Home'}</span>
          </a>

          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div className="max-w-2xl">
              <h1 className="font-display font-bold text-3xl sm:text-4xl lg:text-5xl tracking-tight text-white">
                {lang === 'ar' ? 'المقالات' : 'Articles'}
              </h1>
              <p className="mt-3 text-base sm:text-lg text-slate-300 leading-relaxed">
                {lang === 'ar'
                  ? 'أحدث المقالات والشروحات المنشورة، مرتّبة من الأحدث إلى الأقدم.'
                  : 'Latest published articles and guides, ordered from newest to oldest.'}
              </p>
            </div>
            {!loading && (
              <p className="text-sm text-emerald-300 font-medium tabular-nums">
                {lang === 'ar'
                  ? `${articles.length} مقال منشور`
                  : `${articles.length} published`}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Articles Grid */}
      <section className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 flex-1">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden animate-pulse"
              >
                <div className="w-full aspect-[16/10] bg-slate-200/80" />
                <div className="p-6 space-y-3">
                  <div className="h-3 w-24 bg-slate-200 rounded" />
                  <div className="h-5 w-4/5 bg-slate-200 rounded" />
                  <div className="h-4 w-full bg-slate-100 rounded" />
                  <div className="h-4 w-2/3 bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : articles.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 px-6 py-16 text-center max-w-xl mx-auto">
            <FileText className="w-10 h-10 text-slate-400 mx-auto mb-3" strokeWidth={1.6} />
            <h2 className="font-display font-semibold text-xl text-[#0F172A]">
              {lang === 'ar' ? 'لا توجد مقالات منشورة بعد' : 'No published articles yet'}
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {lang === 'ar'
                ? 'سيتم نشر المقالات الجديدة هنا فور إضافتها من لوحة التحكم.'
                : 'New articles will appear here as soon as they are published.'}
            </p>
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              className="mt-6 inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-violet-700 text-white text-sm font-medium transition-colors"
            >
              {lang === 'ar' ? 'تصفح التطبيقات والروابط' : 'Browse Apps & Links'}
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {articles.map((article) => {
              const href = `/articles/${encodeURIComponent(article.id)}`;
              const dateLabel = formatArticleDate(article.createdAt, lang);
              const excerpt =
                article.description?.trim() || buildArticleExcerpt(article.content, 145);

              return (
                <article
                  key={article.id}
                  className="app-card-lift group flex flex-col bg-white rounded-2xl border border-slate-200/90 hover:border-violet-300 hover:shadow-[0_14px_30px_-18px_rgba(15,23,42,0.28)] overflow-hidden"
                >
                  <a
                    href={href}
                    onClick={(e) => handleLinkClick(e, href)}
                    className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
                  >
                    <ArticleCardImage title={article.title} imageUrl={article.imageUrl} />
                  </a>

                  <div className="flex-1 flex flex-col p-5 sm:p-6">
                    {dateLabel && (
                      <div className="text-xs font-medium text-slate-500 tabular-nums mb-2">
                        <time dateTime={article.createdAt}>{dateLabel}</time>
                      </div>
                    )}

                    <h2 className="font-display font-bold text-lg text-[#0F172A] leading-snug">
                      <a
                        href={href}
                        onClick={(e) => handleLinkClick(e, href)}
                        className="hover:text-violet-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 rounded"
                      >
                        {article.title}
                      </a>
                    </h2>

                    {excerpt && (
                      <p className="mt-2.5 text-sm text-slate-600 leading-relaxed line-clamp-3 flex-1">
                        {excerpt}
                      </p>
                    )}

                    <div className="mt-5 pt-4 border-t border-slate-100">
                      <a
                        href={href}
                        onClick={(e) => handleLinkClick(e, href)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-900 transition-colors"
                      >
                        <span>{lang === 'ar' ? 'قراءة المقال' : 'Read Article'}</span>
                        <ReadMoreIcon className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
