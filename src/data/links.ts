import { AppLinkItem, CategoryMeta, SocialLinkItem } from '../types';
import { isSafeHttpsUrl, isSafeMailtoUrl, sanitizePlainText } from '../utils/security';

export interface SiteInfo {
  brandAr: string;
  brandEn: string;
  tagline: { ar: string; en: string };
  heroDescription: { ar: string; en: string };
  heroImage: string;
  heroImageAlt: { ar: string; en: string };
  ownerEmail: string;
  copyrightYear: string;
}

interface RawabetiRuntimeData {
  siteInfo?: Partial<SiteInfo>;
  categories?: CategoryMeta[];
  apps?: AppLinkItem[];
  socials?: SocialLinkItem[];
}

declare global {
  interface Window {
    RAWABETI_DATA?: RawabetiRuntimeData;
  }
}

const DEFAULT_SITE_INFO: SiteInfo = {
  brandAr: 'روابطي',
  brandEn: 'My Links',
  tagline: {
    ar: 'كل تطبيقاتي وروابطي في مكان واحد.',
    en: 'All my apps and links in one place.',
  },
  heroDescription: {
    ar: 'منصة عربية خفيفة وسريعة تجمع تطبيقاتي التعليمية، ألعاب التحدي والاختبارات، تطبيقات الأطفال والتلوين، مواقعي ومشاريعي الرقمية، وروابط التواصل المباشر.',
    en: 'A fast, lightweight hub bringing together my educational apps, interactive quizzes and games, kids coloring tools, web projects, and personal contact links.',
  },
  heroImage: '/src/assets/images/hero_app_hub_1797612771454.jpg',
  heroImageAlt: {
    ar: 'تصميم معماري عصري لمنصة روابطي يعكس تنظيم التطبيقات والروابط الرقمية',
    en: 'Modern architectural composition representing the organized Rawabeti app hub',
  },
  ownerEmail: 'hello@example.com',
  copyrightYear: '2026',
};

const DEFAULT_CATEGORIES: CategoryMeta[] = [
  {
    id: 'educational',
    orderLabel: { ar: 'أولاً', en: '01' },
    title: { ar: 'التطبيقات التعليمية', en: 'Educational Apps' },
    shortTitle: { ar: 'التعليمية', en: 'Education' },
    description: {
      ar: 'أدوات وتطبيقات تفاعلية مصممة لتبسيط المفاهيم الدراسية ودعم التعلم الذاتي للطلاب والمعلمين.',
      en: 'Interactive tools designed to simplify school concepts and support self-paced learning.',
    },
    accent: 'violet',
  },
  {
    id: 'games',
    orderLabel: { ar: 'ثانياً', en: '02' },
    title: { ar: 'الألعاب والاختبارات', en: 'Games & Quizzes' },
    shortTitle: { ar: 'الألعاب والاختبارات', en: 'Games' },
    description: {
      ar: 'اختبارات معرفية وألعاب تفكير خفيفة تنشّط الذاكرة والتركيز وتعمل مباشرة من المتصفح.',
      en: 'Lightweight trivia quizzes and thinking games that boost focus and run directly in the browser.',
    },
    accent: 'navy',
  },
  {
    id: 'kids',
    orderLabel: { ar: 'ثالثاً', en: '03' },
    title: { ar: 'تطبيقات الأطفال والتلوين', en: 'Kids & Coloring Apps' },
    shortTitle: { ar: 'الأطفال والتلوين', en: 'Kids' },
    description: {
      ar: 'مساحات إبداعية آمنة وبسيطة تساعد الصغار على تعلم الحروف والألوان والرسم باللمس.',
      en: 'Safe, simple creative spaces helping young learners explore letters, colors, and touch drawing.',
    },
    accent: 'emerald',
  },
  {
    id: 'websites',
    orderLabel: { ar: 'رابعاً', en: '04' },
    title: { ar: 'المواقع والمشاريع', en: 'Websites & Projects' },
    shortTitle: { ar: 'المشاريع', en: 'Projects' },
    description: {
      ar: 'مواقع ويب وأدوات متصفح يومية مبنية لتكون سريعة، سهلة الاستخدام، وخالية من التعقيد.',
      en: 'Everyday web utilities and websites built to be fast, practical, and clutter-free.',
    },
    accent: 'indigo',
  },
  {
    id: 'social',
    orderLabel: { ar: 'خامساً', en: '05' },
    title: { ar: 'الروابط الشخصية والتواصل', en: 'Personal Links & Contact' },
    shortTitle: { ar: 'التواصل', en: 'Contact' },
    description: {
      ar: 'تابع آخر الإصدارات والأعمال الجديدة أو تواصل معي مباشرة للاقتراحات والتعاون.',
      en: 'Follow the latest releases and projects or get in touch directly for feedback and collaboration.',
    },
    accent: 'slate',
  },
];

const DEFAULT_APPS: AppLinkItem[] = [
  {
    id: 'edu-multiplication',
    category: 'educational',
    name: { ar: 'تحدي جدول الضرب', en: 'Multiplication Lab' },
    englishLabel: 'Multiplication Lab',
    description: {
      ar: 'تدريب تفاعلي متدرج لحفظ وإتقان جدول الضرب مع توقيت مرن ومراجعة فورية للأخطاء.',
      en: 'Step-by-step interactive practice to master multiplication tables with instant feedback.',
    },
    details: {
      ar: 'يتيح التطبيق اختيار جداول محددة أو تدريب شامل عشوائي، مع تتبع سريع لعدد الإجابات الصحيحة ومؤقت اختياري يناسب الطلاب في المراحل الابتدائية والمتوسطة.',
      en: 'Choose specific tables or randomized full drills, with quick accuracy tracking and an optional timer built for elementary and middle school learners.',
    },
    categoryLabel: { ar: 'رياضيات تفاعلية', en: 'Interactive Math' },
    url: 'https://example.com/apps/multiplication-lab',
    displayUrl: 'example.com/apps/multiplication-lab',
    featured: true,
    isConfigured: false,
    icon: 'calculator',
    accent: 'violet',
    highlights: [
      { ar: 'يعمل دون اتصال بالإنترنت', en: 'Works offline in browser' },
      { ar: 'مناسب للهاتف واللوحي', en: 'Touch-friendly layout' },
      { ar: 'نتيجة فورية بعد كل جولة', en: 'Instant round summary' },
    ],
  },
  {
    id: 'edu-arabic-reader',
    category: 'educational',
    name: { ar: 'رفيق القراءة العربية', en: 'Arabic Reader' },
    englishLabel: 'Arabic Reader',
    description: {
      ar: 'نصوص قرائية مشكولة ومرتبة حسب المستوى لتطوير مهارات الفهم والطلاقة اللغوية.',
      en: 'Vocalized Arabic reading passages organized by level to strengthen comprehension and fluency.',
    },
    details: {
      ar: 'يوفر إمكانية تكبير الخط وتبديل عرض التشكيل وأسئلة فهم قصيرة في نهاية كل نص لمساعدة الطالب على التركيز والاستيعاب.',
      en: 'Includes adjustable font sizing, diacritics toggle, and short comprehension questions after each passage.',
    },
    categoryLabel: { ar: 'لغة عربية', en: 'Arabic Language' },
    url: 'https://example.com/apps/arabic-reader',
    displayUrl: 'example.com/apps/arabic-reader',
    isConfigured: false,
    icon: 'book-open',
    accent: 'navy',
    highlights: [
      { ar: 'خط عربي مريح للعين', en: 'Clear reading typography' },
      { ar: 'تحكم بحجم النص والتشكيل', en: 'Text size and tashkeel control' },
      { ar: 'أسئلة فهم بعد كل قصة', en: 'Built-in comprehension checks' },
    ],
  },
  {
    id: 'edu-study-planner',
    category: 'educational',
    name: { ar: 'المفكرة المدرسية الذكية', en: 'Study Planner' },
    englishLabel: 'Study Planner',
    description: {
      ar: 'تنظيم الواجبات ومواعيد الاختبارات وجدول الحصص مباشرة من المتصفح بدون تسجيل.',
      en: 'Organize homework, exam dates, and class schedules right in the browser with no sign-up.',
    },
    details: {
      ar: 'تُحفظ جميع المهام والجداول محلياً داخل متصفح الجهاز دون أي خادم خارجي، مما يمنح الطالب خصوصية كاملة وسرعة في التعديل.',
      en: 'All tasks and schedules stay stored locally on the device for instant access and full privacy.',
    },
    categoryLabel: { ar: 'تنظيم الدراسة', en: 'Study Tool' },
    url: 'https://example.com/apps/study-planner',
    displayUrl: 'example.com/apps/study-planner',
    isConfigured: false,
    icon: 'calendar',
    accent: 'emerald',
    highlights: [
      { ar: 'حفظ محلي تلقائي', en: 'Automatic local save' },
      { ar: 'بدون حساب أو تسجيل', en: 'No account required' },
      { ar: 'ترتيب واضح حسب الأولوية', en: 'Priority task grouping' },
    ],
  },
  {
    id: 'edu-flashcards',
    category: 'educational',
    name: { ar: 'بطاقات المراجعة السريعة', en: 'Flashcards Deck' },
    englishLabel: 'Flashcards Deck',
    description: {
      ar: 'أداة بسيطة لإنشاء بطاقات المفاهيم والمصطلحات ومراجعتها بسرعة قبل الاختبارات.',
      en: 'Simple deck creator for reviewing key concepts and vocabulary ahead of exams.',
    },
    details: {
      ar: 'تساعد على تقسيم المعلومة إلى سؤال وجواب مع حركة قلب سلسة وفرز البطاقات التي تحتاج إلى إعادة مراجعة.',
      en: 'Splits knowledge into crisp question-and-answer cards with smooth flips and quick review sorting.',
    },
    categoryLabel: { ar: 'مراجعة وحفظ', en: 'Revision Aid' },
    url: 'https://example.com/apps/flashcards',
    displayUrl: 'example.com/apps/flashcards',
    isConfigured: false,
    icon: 'layers',
    accent: 'indigo',
    highlights: [
      { ar: 'تصميم خفيف وسريع', en: 'Fast lightweight interface' },
      { ar: 'دعم العربية والإنجليزية', en: 'Arabic & English support' },
      { ar: 'فرز البطاقات الصعبة', en: 'Focus on tricky cards' },
    ],
  },
  {
    id: 'game-trivia',
    category: 'games',
    name: { ar: 'ساحة الأسئلة الثقافية', en: 'Trivia Arena' },
    englishLabel: 'Trivia Arena',
    description: {
      ar: 'اختبارات منوعة في العلوم والتاريخ والجغرافيا بمستويات صعوبة متدرجة ومشوقة.',
      en: 'Varied quizzes covering science, history, and geography across multiple difficulty tiers.',
    },
    details: {
      ar: 'استمتع بجولات سريعة من عشر أسئلة مع توضيح الإجابة الصحيحة بعد كل سؤال وحساب أعلى نتيجة محفوظة في متصفحك.',
      en: 'Play quick ten-question rounds with explanations after each choice and local high-score tracking.',
    },
    categoryLabel: { ar: 'اختبار معرفي', en: 'Knowledge Quiz' },
    url: 'https://example.com/games/trivia-arena',
    displayUrl: 'example.com/games/trivia-arena',
    featured: true,
    isConfigured: false,
    icon: 'trophy',
    accent: 'violet',
    highlights: [
      { ar: 'أقسام ثقافية متنوعة', en: 'Multiple topic categories' },
      { ar: 'معلومات مضافة لكل سؤال', en: 'Short answer explanations' },
      { ar: 'حفظ أفضل نتيجة محلياً', en: 'Local best-score memory' },
    ],
  },
  {
    id: 'game-memory',
    category: 'games',
    name: { ar: 'لعبة الذاكرة البصرية', en: 'Memory Match' },
    englishLabel: 'Memory Match',
    description: {
      ar: 'مطابقة البطاقات وتنشيط التركيز وسرعة البديهة ضمن شبكات مناسبة للصغار والكبار.',
      en: 'Match pairs to sharpen memory and visual focus across grid sizes for all ages.',
    },
    details: {
      ar: 'اختر حجم الشبكة المناسب وابدأ التحدي بأقل عدد من المحاولات، مع مؤثرات بصرية هادئة وأيقونات واضحة عالية التباين.',
      en: 'Pick your preferred grid size and finish with the fewest moves using clean high-contrast symbols.',
    },
    categoryLabel: { ar: 'لعبة تركيز', en: 'Focus Game' },
    url: 'https://example.com/games/memory-match',
    displayUrl: 'example.com/games/memory-match',
    isConfigured: false,
    icon: 'brain',
    accent: 'emerald',
    highlights: [
      { ar: 'ثلاث مستويات للشبكة', en: 'Three grid difficulties' },
      { ar: 'عدّاد حركات وزمن', en: 'Move and timer tracker' },
      { ar: 'متعة لكل الأعمار', en: 'Suitable for all ages' },
    ],
  },
  {
    id: 'game-word-puzzle',
    category: 'games',
    name: { ar: 'لغز الكلمات العربية', en: 'Arabic Word Puzzle' },
    englishLabel: 'Word Puzzle',
    description: {
      ar: 'كوّن الكلمات العربية الصحيحة من الحروف المتاحة وتجاوز مراحل متجددة يومياً.',
      en: 'Form valid Arabic words from given letters and progress through engaging stages.',
    },
    details: {
      ar: 'تحدي لغوي يثري الحصيلة المعرفية ويقوي التهجئة الصحيحة عبر تلميحات ذكية متوازنة دون تعقيد.',
      en: 'A language challenge that enriches vocabulary and spelling with balanced, helpful hints.',
    },
    categoryLabel: { ar: 'ألعاب كلمات', en: 'Word Game' },
    url: 'https://example.com/games/word-puzzle',
    displayUrl: 'example.com/games/word-puzzle',
    isConfigured: false,
    icon: 'spell-check',
    accent: 'navy',
    highlights: [
      { ar: 'يثري المفردات العربية', en: 'Builds Arabic vocabulary' },
      { ar: 'تلميحات عند الحاجة', en: 'Optional stage hints' },
      { ar: 'واجهة لمس سريعة', en: 'Responsive letter tiles' },
    ],
  },
  {
    id: 'game-mental-math',
    category: 'games',
    name: { ar: 'اختبار السرعة الحسابية', en: 'Mental Math Sprint' },
    englishLabel: 'Math Sprint',
    description: {
      ar: 'مسائل حساب ذهني سريعة لاختبار الدقة والتركيز في جولات مدتها ستون ثانية.',
      en: 'Rapid mental arithmetic rounds testing speed and accuracy in sixty seconds.',
    },
    details: {
      ar: 'اختر العمليات الحسابية (الجمع، الطرح، الضرب، القسمة) ونافس نفسك لتحقيق أسرع سلسلة إجابات صحيحة.',
      en: 'Select addition, subtraction, multiplication, or division and beat your best streak.',
    },
    categoryLabel: { ar: 'تحدي سرعة', en: 'Speed Challenge' },
    url: 'https://example.com/games/math-sprint',
    displayUrl: 'example.com/games/math-sprint',
    isConfigured: false,
    icon: 'timer',
    accent: 'indigo',
    highlights: [
      { ar: 'جولات مدتها دقيقة واحدة', en: 'One-minute sprint rounds' },
      { ar: 'تخصيص نوع العمليات', en: 'Custom operation filters' },
      { ar: 'إحصاءات دقيقة للنتيجة', en: 'Clear accuracy breakdown' },
    ],
  },
  {
    id: 'kids-coloring',
    category: 'kids',
    name: { ar: 'مرسم الألوان الصغير', en: 'Kids Coloring Studio' },
    englishLabel: 'Coloring Studio',
    description: {
      ar: 'لوحات تلوين رقمية آمنة وبسيطة تعمل باللمس مع مجموعة ألوان مبهجة وحفظ الصورة.',
      en: 'Safe, simple touch-friendly coloring sheets with vibrant palettes and image download.',
    },
    details: {
      ar: 'مخصص للأطفال برسومات واضحة وأزرار كبيرة سهلة الضغط، دون إعلانات أو روابط خارجية مشتتة، مع زر تنزيل اللوحة النهائية.',
      en: 'Built for young hands with bold outlines, large buttons, zero distractions, and one-tap artwork saving.',
    },
    categoryLabel: { ar: 'رسم وتلوين', en: 'Art & Coloring' },
    url: 'https://example.com/kids/coloring-studio',
    displayUrl: 'example.com/kids/coloring-studio',
    featured: true,
    isConfigured: false,
    icon: 'palette',
    accent: 'emerald',
    highlights: [
      { ar: 'آمن تماماً وخالٍ من الإعلانات', en: 'Safe and ad-free' },
      { ar: 'حفظ اللوحة كصورة', en: 'Save finished artwork' },
      { ar: 'أدوات كبيرة مناسبة للأطفال', en: 'Kid-sized touch controls' },
    ],
  },
  {
    id: 'kids-letters',
    category: 'kids',
    name: { ar: 'عالم الحروف والأرقام', en: 'Letters & Numbers' },
    englishLabel: 'Letters & Numbers',
    description: {
      ar: 'تعلم كتابة ونطق الحروف العربية والأرقام من خلال أنشطة بصرية ممتعة وبسيطة.',
      en: 'Learn Arabic letters and numbers through friendly visual tracing and recognition activities.',
    },
    details: {
      ar: 'يساعد الأطفال في مرحلة التأسيس على ربط شكل الحرف بكلمات مألوفة والتدرب على تتبع المسار بإصبع اليد على الأجهزة اللوحية.',
      en: 'Helps early learners connect letter shapes with familiar words and trace strokes on tablets.',
    },
    categoryLabel: { ar: 'تعليم مبكر', en: 'Early Learning' },
    url: 'https://example.com/kids/letters-numbers',
    displayUrl: 'example.com/kids/letters-numbers',
    isConfigured: false,
    icon: 'languages',
    accent: 'violet',
    highlights: [
      { ar: 'تدريب على تتبع الحروف', en: 'Interactive letter tracing' },
      { ar: 'أمثلة مصورة واضحة', en: 'Clear visual examples' },
      { ar: 'واجهة هادئة ومحببة', en: 'Calm friendly interface' },
    ],
  },
  {
    id: 'kids-shapes',
    category: 'kids',
    name: { ar: 'تطابق الأشكال والألوان', en: 'Shapes Explorer' },
    englishLabel: 'Shapes Explorer',
    description: {
      ar: 'نشاط تعليمي لطيف لتعريف الصغار بالأشكال الهندسية الأساسية وفرز الألوان بسهولة.',
      en: 'Gentle matching activity introducing basic geometric shapes and color sorting.',
    },
    details: {
      ar: 'ينمي التآزر البصري ومهارات الملاحظة الأولية عبر مراحل قصيرة ومشجعة لا تتطلب قراءة مطولة.',
      en: 'Builds early observation skills through short encouraging stages without heavy reading.',
    },
    categoryLabel: { ar: 'مهارات مبكرة', en: 'Early Skills' },
    url: 'https://example.com/kids/shapes-explorer',
    displayUrl: 'example.com/kids/shapes-explorer',
    isConfigured: false,
    icon: 'shapes',
    accent: 'navy',
    highlights: [
      { ar: 'خطوات بسيطة وواضحة', en: 'Simple guided steps' },
      { ar: 'تمييز الأشكال والألوان', en: 'Shape & color recognition' },
      { ar: 'تشجيع بصري لطيف', en: 'Positive visual cues' },
    ],
  },
  {
    id: 'web-templates',
    category: 'websites',
    name: { ar: 'مكتبة القوالب العربية', en: 'Arabic Web Templates' },
    englishLabel: 'RTL Templates',
    description: {
      ar: 'قوالب HTML وCSS جاهزة وسريعة الاستجابة ومصممة خصيصاً للمحتوى العربي RTL.',
      en: 'Lightweight responsive HTML & CSS starter templates crafted specifically for Arabic RTL.',
    },
    details: {
      ar: 'مجموعة من الهياكل الجاهزة لصفحات الهبوط والسير الذاتية والمدونات البسيطة، قابلة للنشر مباشرة على Netlify وGitHub Pages.',
      en: 'Clean starter layouts for landing pages, portfolios, and blogs ready for Netlify and GitHub Pages.',
    },
    categoryLabel: { ar: 'تطوير ويب', en: 'Web Templates' },
    url: 'https://example.com/projects/rtl-templates',
    displayUrl: 'example.com/projects/rtl-templates',
    featured: true,
    isConfigured: false,
    icon: 'layout',
    accent: 'indigo',
    highlights: [
      { ar: 'دعم أصلي لاتجاه RTL', en: 'Native RTL architecture' },
      { ar: 'كود نظيف سهل التعديل', en: 'Easy-to-edit static files' },
      { ar: 'جاهز للاستضافة المجانية', en: 'Static hosting ready' },
    ],
  },
  {
    id: 'web-image-prep',
    category: 'websites',
    name: { ar: 'أداة تجهيز الصور السريع', en: 'Quick Image Prep' },
    englishLabel: 'Image Prep',
    description: {
      ar: 'أداة خفيفة تعمل داخل المتصفح لتغيير أبعاد الصور وضغطها قبل النشر على الويب.',
      en: 'In-browser utility to resize and compress images locally before publishing to the web.',
    },
    details: {
      ar: 'تتم معالجة الصور بالكامل داخل جهازك دون رفعها إلى أي خادم، مع مقارنة فورية لحجم الملف قبل التعديل وبعده.',
      en: 'Processes everything locally inside your browser with zero uploads and instant size comparison.',
    },
    categoryLabel: { ar: 'أداة متصفح', en: 'Browser Utility' },
    url: 'https://example.com/projects/image-prep',
    displayUrl: 'example.com/projects/image-prep',
    isConfigured: false,
    icon: 'image',
    accent: 'navy',
    highlights: [
      { ar: 'خصوصية كاملة بلا رفع ملفات', en: 'Zero server uploads' },
      { ar: 'معاينة فورية للجودة', en: 'Live quality preview' },
      { ar: 'تنزيل مباشر بضغطة واحدة', en: 'One-click download' },
    ],
  },
  {
    id: 'web-notes',
    category: 'websites',
    name: { ar: 'بوابة الملاحظات اليومية', en: 'Local Notes Pad' },
    englishLabel: 'Notes Pad',
    description: {
      ar: 'مساحة كتابة نظيفة لحفظ الأفكار والملاحظات محلياً داخل المتصفح مع بحث سريع.',
      en: 'Distraction-free writing pad saving ideas locally in your browser with instant search.',
    },
    details: {
      ar: 'مثالية لتدوين المسودات السريعة وقوائم العمل اليومية مع إمكانية النسخ أو التصدير كملف نصي بسيط.',
      en: 'Great for quick drafts and daily checklists with one-click copy or plain text export.',
    },
    categoryLabel: { ar: 'إنتاجية', en: 'Productivity' },
    url: 'https://example.com/projects/notes-pad',
    displayUrl: 'example.com/projects/notes-pad',
    isConfigured: false,
    icon: 'file-text',
    accent: 'violet',
    highlights: [
      { ar: 'بحث فوري داخل الملاحظات', en: 'Instant local search' },
      { ar: 'تصدير كملف نصي', en: 'Plain text export' },
      { ar: 'فتح فوري دون انتظار', en: 'Instant load speed' },
    ],
  },
  {
    id: 'web-bookmarks',
    category: 'websites',
    name: { ar: 'منظم الروابط السريع', en: 'Quick Bookmark Hub' },
    englishLabel: 'Bookmark Hub',
    description: {
      ar: 'واجهة مبسطة لتصنيف المواقع المفضلة والمراجع الدراسية والوصول إليها بسهولة.',
      en: 'Streamlined launcher to organize favorite websites and study resources by topic.',
    },
    details: {
      ar: 'يساعد على جمع الروابط اليومية المتكررة في صفحة واحدة منظمة وخفيفة مناسبة لتعيينها كصفحة بداية للمتصفح.',
      en: 'Keeps frequently visited resources in a single tidy page suitable as a browser start page.',
    },
    categoryLabel: { ar: 'تنظيم وروابط', en: 'Bookmarks' },
    url: 'https://example.com/projects/bookmark-hub',
    displayUrl: 'example.com/projects/bookmark-hub',
    isConfigured: false,
    icon: 'bookmark',
    accent: 'emerald',
    highlights: [
      { ar: 'تصنيفات مرنة ومرتبة', en: 'Clean folder structure' },
      { ar: 'مثالي كصفحة بداية', en: 'Ideal browser start page' },
      { ar: 'يعمل على كل الشاشات', en: 'Fully responsive design' },
    ],
  },
];

const DEFAULT_SOCIALS: SocialLinkItem[] = [
  {
    id: 'social-github',
    name: { ar: 'GitHub', en: 'GitHub' },
    handle: '@username',
    description: {
      ar: 'المستودعات البرمجية والأكواد مفتوحة المصدر ومشاريع GitHub Pages.',
      en: 'Source code repositories, open-source projects, and GitHub Pages builds.',
    },
    url: 'https://github.com/username',
    displayUrl: 'github.com/username',
    isConfigured: false,
    icon: 'github',
  },
  {
    id: 'social-x',
    name: { ar: 'منصة X', en: 'X (Twitter)' },
    handle: '@username',
    description: {
      ar: 'آخر الأخبار والتحديثات ومواعيد إطلاق التطبيقات والألعاب الجديدة.',
      en: 'Latest updates, notes, and new app or game launch announcements.',
    },
    url: 'https://x.com/username',
    displayUrl: 'x.com/username',
    isConfigured: false,
    icon: 'at-sign',
  },
  {
    id: 'social-youtube',
    name: { ar: 'YouTube', en: 'YouTube' },
    handle: '@username',
    description: {
      ar: 'شروحات سريعة وعروض مرئية لطريقة استخدام التطبيقات التعليمية والأدوات.',
      en: 'Short walkthroughs and visual demos of educational apps and web tools.',
    },
    url: 'https://youtube.com/@username',
    displayUrl: 'youtube.com/@username',
    isConfigured: false,
    icon: 'youtube',
  },
  {
    id: 'social-linkedin',
    name: { ar: 'LinkedIn', en: 'LinkedIn' },
    handle: 'in/username',
    description: {
      ar: 'الملف المهني والخبرات وفرص التعاون في تطوير التطبيقات والمواقع.',
      en: 'Professional profile, background, and project collaboration inquiries.',
    },
    url: 'https://linkedin.com/in/username',
    displayUrl: 'linkedin.com/in/username',
    isConfigured: false,
    icon: 'briefcase',
  },
  {
    id: 'social-telegram',
    name: { ar: 'Telegram', en: 'Telegram' },
    handle: '@username',
    description: {
      ar: 'قناة التحديثات السريعة والتنبيهات المباشرة فور نشر أي مشروع جديد.',
      en: 'Direct broadcast channel for instant updates whenever a new project ships.',
    },
    url: 'https://t.me/username',
    displayUrl: 't.me/username',
    isConfigured: false,
    icon: 'send',
  },
  {
    id: 'social-email',
    name: { ar: 'البريد الإلكتروني', en: 'Email' },
    handle: 'hello@example.com',
    description: {
      ar: 'للتواصل المباشر، إرسال الاقتراحات، أو الاستفسار عن أي تطبيق.',
      en: 'Direct contact for feedback, suggestions, or questions about any app.',
    },
    url: 'mailto:hello@example.com',
    displayUrl: 'hello@example.com',
    isConfigured: true,
    icon: 'mail',
    isEmail: true,
  },
];

const VALID_ACCENTS: AppLinkItem['accent'][] = ['violet', 'navy', 'emerald', 'indigo'];

function stripProtocolForDisplay(url: string): string {
  return url.replace(/^https:\/\//i, '').replace(/\/$/, '');
}

function sanitizeHighlights(raw: unknown): AppLinkItem['highlights'] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((h): h is { ar?: unknown; en?: unknown } => Boolean(h && typeof h === 'object'))
    .map((h) => {
      const ar = sanitizePlainText(h.ar);
      const en = sanitizePlainText(h.en, ar);
      return { ar: ar || en, en: en || ar };
    })
    .filter((h) => h.ar.length > 0);
}

function sanitizeAppList(raw: AppLinkItem[] | undefined): AppLinkItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_APPS;
  return raw
    .filter((item) => item && typeof item.id === 'string' && typeof item.category === 'string')
    .map((item) => {
      const safeUrl = isSafeHttpsUrl(item.url) ? item.url.trim() : '';
      const rawAccent = item.accent;
      const accent: AppLinkItem['accent'] = VALID_ACCENTS.includes(rawAccent)
        ? rawAccent
        : 'violet';
      const fallbackDisplay = safeUrl ? stripProtocolForDisplay(safeUrl) : '';
      const nameAr = sanitizePlainText(item.name?.ar, item.id);
      const nameEn = sanitizePlainText(item.name?.en, nameAr);
      const descAr = sanitizePlainText(item.description?.ar);
      const descEn = sanitizePlainText(item.description?.en, descAr);
      const catAr = sanitizePlainText(item.categoryLabel?.ar, item.category);
      const catEn = sanitizePlainText(item.categoryLabel?.en, catAr);
      return {
        ...item,
        name: { ar: nameAr, en: nameEn },
        englishLabel: item.englishLabel ? sanitizePlainText(item.englishLabel) : undefined,
        description: { ar: descAr, en: descEn },
        details: {
          ar: sanitizePlainText(item.details?.ar, descAr),
          en: sanitizePlainText(item.details?.en, descEn),
        },
        categoryLabel: { ar: catAr, en: catEn },
        displayUrl: sanitizePlainText(item.displayUrl, fallbackDisplay),
        url: safeUrl,
        accent,
        icon: item.icon || 'layers',
        highlights: sanitizeHighlights(item.highlights),
        featured: Boolean(item.featured),
        isConfigured: Boolean(item.isConfigured && safeUrl),
      };
    });
}

function sanitizeSocialList(raw: SocialLinkItem[] | undefined): SocialLinkItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_SOCIALS;
  return raw
    .filter((item) => item && typeof item.id === 'string')
    .map((item) => {
      const isEmail = Boolean(item.isEmail);
      const valid = isEmail ? isSafeMailtoUrl(item.url) : isSafeHttpsUrl(item.url);
      const nameAr = sanitizePlainText(item.name?.ar, item.id);
      const nameEn = sanitizePlainText(item.name?.en, nameAr);
      const handle = sanitizePlainText(item.handle);
      const descAr = sanitizePlainText(item.description?.ar);
      const descEn = sanitizePlainText(item.description?.en, descAr);
      return {
        ...item,
        name: { ar: nameAr, en: nameEn },
        handle,
        description: { ar: descAr, en: descEn },
        displayUrl: sanitizePlainText(item.displayUrl, handle),
        url: valid ? item.url.trim() : '',
        icon: item.icon || 'at-sign',
        isConfigured: Boolean(item.isConfigured && valid),
      };
    });
}

const runtimeData: RawabetiRuntimeData =
  typeof window !== 'undefined' && window.RAWABETI_DATA ? window.RAWABETI_DATA : {};

export const SITE_INFO: SiteInfo = {
  ...DEFAULT_SITE_INFO,
  ...(runtimeData.siteInfo || {}),
};

export const CATEGORIES: CategoryMeta[] =
  Array.isArray(runtimeData.categories) && runtimeData.categories.length > 0
    ? runtimeData.categories
    : DEFAULT_CATEGORIES;

export const APP_LINKS: AppLinkItem[] = sanitizeAppList(runtimeData.apps);

export const SOCIAL_LINKS: SocialLinkItem[] = sanitizeSocialList(runtimeData.socials);
