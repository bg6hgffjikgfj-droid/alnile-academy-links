import { CategoryMeta, Lang } from '../types';

interface SectionHeaderProps {
  category: CategoryMeta;
  lang: Lang;
  itemCount: number;
}

const ORDER_TEXT_COLORS: Record<CategoryMeta['accent'], string> = {
  violet: 'text-violet-700',
  navy: 'text-slate-700',
  emerald: 'text-emerald-700',
  indigo: 'text-indigo-700',
  slate: 'text-slate-700',
};

export function SectionHeader({ category, lang, itemCount }: SectionHeaderProps) {
  return (
    <div className="pb-5 border-b border-slate-200/90">
      <div className="flex items-center gap-2 text-xs font-semibold">
        <span className={ORDER_TEXT_COLORS[category.accent]}>
          {category.orderLabel[lang]}
        </span>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span className="text-slate-500 font-normal tabular-nums">
          {lang === 'ar'
            ? `${itemCount} عناصر`
            : `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`}
        </span>
      </div>

      <h2 className="mt-1.5 font-display font-bold text-2xl sm:text-3xl text-[#0F172A] tracking-tight">
        {category.title[lang]}
      </h2>

      <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
        {category.description[lang]}
      </p>
    </div>
  );
}
