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
  

  apps: [{ id: 'ikhtibarat-arabia', category: 'apps', name: { ar: 'اختبارات عربية', en: 'Arabic Quizzes' }, description: { ar: 'تطبيق اختبارات عربية فيه أسئلة متنوعة في اللغة العربية لقياس مستواك وتقوية مهاراتك في اللهجات العربية وغيرها، مع نتائج فورية بعد كل اختبار.', en: 'Arabic quizzes with instant results.' }, details: { ar: 'تطبيق اختبارات عربية فيه أسئلة متنوعة في اللغة العربية لقياس مستواك وتقوية مهاراتك في اللهجات العربية وغيرها، مع نتائج فورية بعد كل اختبار.', en: 'Arabic quizzes with instant results.' }, categoryLabel: { ar: 'تطبيقاتي', en: 'My Apps' }, url: 'https://ikhtibarat-arabia.netlify.app', displayUrl: 'ikhtibarat-arabia.netlify.app', status: 'published', order: 0, isConfigured: true, icon: 'spell-check', accent: 'violet', highlights: [] },
{ id: 'tahadi-allahjat', category: 'apps', name: { ar: 'تحدي اللهجات الخليجية', en: 'Gulf Dialects Challenge' }, description: { ar: 'لعبة ممتعة لاختبار معرفتك بكلمات ومعاني لهجات الخليج، جاوب على الأسئلة واجمع النقاط وتحدى أصحابك لمعرفة من الأقوى في فهم اللهجة.', en: 'A fun Gulf dialects game.' }, details: { ar: 'لعبة ممتعة لاختبار معرفتك بكلمات ومعاني لهجات الخليج، جاوب على الأسئلة واجمع النقاط وتحدى أصحابك لمعرفة من الأقوى في فهم اللهجة.', en: 'A fun Gulf dialects game.' }, categoryLabel: { ar: 'تطبيقاتي', en: 'My Apps' }, url: 'https://tahadi-allahjat-alkhalijia.netlify.app', displayUrl: 'tahadi-allahjat-alkhalijia.netlify.app', status: 'published', order: 1, isConfigured: true, icon: 'trophy', accent: 'indigo', highlights: [] },
{ id: 'ikhtabir-shakhsiatak', category: 'apps', name: { ar: 'اختبر شخصيتك', en: 'Test Your Personality' }, description: { ar: 'تطبيق اختبر شخصيتك فيه اختبارات ممتعة تكشف سمات شخصيتك وطريقة تفكيرك من خلال إجاباتك على أسئلة بسيطة، وشارك نتيجتك مع أصحابك.', en: 'Fun personality tests.' }, details: { ar: 'تطبيق اختبر شخصيتك فيه اختبارات ممتعة تكشف سمات شخصيتك وطريقة تفكيرك من خلال إجاباتك على أسئلة بسيطة، وشارك نتيجتك مع أصحابك.', en: 'Fun personality tests.' }, categoryLabel: { ar: 'تطبيقاتي', en: 'My Apps' }, url: 'https://ikhtabir-shakhsiatak.netlify.app', displayUrl: 'ikhtabir-shakhsiatak.netlify.app', status: 'published', order: 2, isConfigured: true, icon: 'brain', accent: 'emerald', highlights: [] },
{ id: 'ad-offer-1', category: 'ads', name: { ar: 'عروض وخدمات مميزة', en: 'Featured Offers' }, description: { ar: 'اكتشف عروضاً وخدمات مميزة مختارة لك، اضغط على الرابط لتصفح أحدث العروض والاستفادة منها.', en: 'Featured offers and services.' }, details: { ar: 'اكتشف عروضاً وخدمات مميزة مختارة لك، اضغط على الرابط لتصفح أحدث العروض والاستفادة منها.', en: 'Featured offers and services.' }, categoryLabel: { ar: 'إعلاناتي', en: 'My Ads' }, url: 'https://motionless-bus.com/etyDCx', displayUrl: 'motionless-bus.com/etyDCx', status: 'published', order: 0, isConfigured: true, icon: 'bookmark', accent: 'emerald', highlights: [] },
{ id: 'ad-offer-2', category: 'ads', name: { ar: 'عروض وخدمات مميزة', en: 'Featured Offers' }, description: { ar: 'اكتشف عروضاً وخدمات مميزة مختارة لك، اضغط على الرابط لتصفح أحدث العروض والاستفادة منها.', en: 'Featured offers and services.' }, details: { ar: 'اكتشف عروضاً وخدمات مميزة مختارة لك، اضغط على الرابط لتصفح أحدث العروض والاستفادة منها.', en: 'Featured offers and services.' }, categoryLabel: { ar: 'إعلاناتي', en: 'My Ads' }, url: 'https://motionless-bus.com/voUFRb', displayUrl: 'motionless-bus.com/voUFRb', status: 'published', order: 1, isConfigured: true, icon: 'bookmark', accent: 'emerald', highlights: [] },
{ id: 'mondiad', category: 'ads', name: { ar: 'Mondiad | اربح من إشعارات موقعك', en: 'Mondiad' }, description: { ar: 'حوّل زوار موقعك لدخل من إعلانات الإشعارات Push، الزائر بيشترك مرة واحدة وانت بتكسب من كل إشعار.', en: 'Earn from push ads.' }, details: { ar: 'حوّل زوار موقعك لدخل من إعلانات الإشعارات Push، الزائر بيشترك مرة واحدة وانت بتكسب من كل إشعار.', en: 'Earn from push ads.' }, categoryLabel: { ar: 'إعلاناتي', en: 'My Ads' }, url: 'https://mondiad.com?refid=32866', displayUrl: 'mondiad.com?refid=32866', status: 'published', order: 2, isConfigured: true, icon: 'send', accent: 'indigo', highlights: [] },
{ id: 'hilltopads', category: 'ads', name: { ar: 'HilltopAds | اربح من إعلانات موقعك', en: 'HilltopAds' }, description: { ar: 'شركة إعلانات للمواقع والتطبيقات، بتقبل المواقع الصغيرة من غير شرط عدد زيارات، حط كود الإعلان وابدأ تكسب من كل زيارة.', en: 'Ad network for websites.' }, details: { ar: 'شركة إعلانات للمواقع والتطبيقات، بتقبل المواقع الصغيرة من غير شرط عدد زيارات، حط كود الإعلان وابدأ تكسب من كل زيارة.', en: 'Ad network for websites.' }, categoryLabel: { ar: 'إعلاناتي', en: 'My Ads' }, url: 'https://hilltopads.com/?ref=416847', displayUrl: 'hilltopads.com/?ref=416847', status: 'published', order: 3, isConfigured: true, icon: 'layout', accent: 'violet', highlights: [] },
{ id: 'daily-azkari', category: 'ads', name: { ar: 'أذكاري اليومية', en: 'Daily Azkar' }, description: { ar: 'رفيقك اليومي للأذكار والأدعية، أذكار الصباح والمساء وأدعية مأثورة بتصميم بسيط ومريح، لتجعل ذكر الله عادة يومية أينما كنت.', en: 'Daily azkar companion.' }, details: { ar: 'رفيقك اليومي للأذكار والأدعية، أذكار الصباح والمساء وأدعية مأثورة بتصميم بسيط ومريح، لتجعل ذكر الله عادة يومية أينما كنت.', en: 'Daily azkar companion.' }, categoryLabel: { ar: 'إعلاناتي', en: 'My Ads' }, url: 'https://daily-azkari.bg6hgffjikgfj.workers.dev', displayUrl: 'daily-azkari.bg6hgffjikgfj.workers.dev', status: 'published', order: 4, isConfigured: true, icon: 'book-open', accent: 'emerald', highlights: [] }]],

  socials: [],
};
