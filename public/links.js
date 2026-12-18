/**
 * =========================================================================
 *  ملف البيانات الرئيسي — روابطي | My Links (links.js)
 * =========================================================================
 *  تتم إدارة جميع الروابط (تطبيقاتي وإعلاناتي) مباشرة من لوحة التحكم (/admin).
 * =========================================================================
 */

window.RAWABETI_DATA = {
  siteInfo: {
    brandAr: 'روابطي',
    brandEn: 'My Links',
    tagline: {
      ar: 'كل تطبيقاتي وروابطي في مكان واحد.',
      en: 'All my apps and links in one place.',
    },
    heroDescription: {
      ar: 'منصة عربية خفيفة وسريعة تجمع تطبيقاتي وإعلاناتي في مكان واحد ومنظّم للوصول السريع من الهاتف والكمبيوتر.',
      en: 'A fast, lightweight Arabic hub bringing together my apps and ads in one clean place across mobile and desktop.',
    },
    heroImage: '/src/assets/images/hero_app_hub_1797612771454.jpg',
    heroImageAlt: {
      ar: 'تصميم معماري عصري لمنصة روابطي يعكس تنظيم التطبيقات والروابط الرقمية',
      en: 'Modern architectural composition representing the organized Rawabeti app hub',
    },
    ownerEmail: '',
    copyrightYear: '2026',
  },

  categories: [
    {
      id: 'apps',
      orderLabel: { ar: 'أولاً', en: '01' },
      title: { ar: 'تطبيقاتي', en: 'My Apps' },
      shortTitle: { ar: 'تطبيقاتي', en: 'My Apps' },
      description: {
        ar: 'روابط تطبيقاتي الحقيقية ومشاريعي المباشرة في مكان واحد.',
        en: 'Direct links to my real apps and live projects in one place.',
      },
      accent: 'violet',
      kind: 'apps',
      order: 0,
    },
    {
      id: 'ads',
      orderLabel: { ar: 'ثانياً', en: '02' },
      title: { ar: 'إعلاناتي', en: 'My Ads' },
      shortTitle: { ar: 'إعلاناتي', en: 'My Ads' },
      description: {
        ar: 'روابط إعلاناتي والعروض المنشورة حالياً.',
        en: 'Links to my current ads and featured promotions.',
      },
      accent: 'emerald',
      kind: 'apps',
      order: 1,
    },
  ],

  apps: [],

  socials: [],
};
