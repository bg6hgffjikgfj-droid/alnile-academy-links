# روابطي | My Links

**كل تطبيقاتي وروابطي في مكان واحد.**

منصة عربية سريعة وقابلة للتثبيت كتطبيق (PWA) تجمع التطبيقات والمشاريع والروابط الشخصية والمقالات، مع **لوحة تحكم سرية عربية بالكامل على `/admin`** تعمل عبر **Netlify Functions (`netlify/functions/api.mts`)** ومخزن **Netlify Blobs (`@netlify/blobs`)** لتحديث التطبيقات والأقسام والمقالات وروابط التواصل فوراً لجميع الزوار.

## النشر والتشغيل على Netlify

1. اربط المستودع مع Netlify، وتُقرأ الإعدادات تلقائياً من ملف `netlify.toml`:
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Functions directory: `netlify/functions`
2. يُفعَّل مخزن **Netlify Blobs** تلقائياً باسم المتجر `rawabeti-data` لحفظ الروابط والمقالات وكلمة مرور الإدارة المشفّرة.
3. افتح لوحة التحكم عبر:
   `https://your-site.netlify.app/admin`

> في أول دخول إلى `/admin`، ستظهر شاشة تعيين كلمة مرور جديدة لمرة واحدة (8 أحرف فأكثر)، وتُحفظ مشفّرة (`PBKDF2-SHA256`) داخل مخزن Netlify Blobs. ويمكن أيضاً ضبط `ADMIN_PASSWORD` أو `SESSION_SECRET` كمتغيرات بيئة في إعدادات Netlify.

## ملفات المشروع

- `netlify/functions/api.mts` — دالة Netlify الموحدة لمسارات `/api/*` و`/api/articles*` باستخدام `@netlify/blobs`.
- `netlify.toml` — إعدادات البناء والنشر والتحويلات على Netlify.
- `shared/defaultCatalog.ts` — البيانات الافتراضية الأساسية للروابط والأقسام حتى قبل أي حفظ.
- `shared/auth.ts` — المصادقة (`PBKDF2-SHA256` و`HMAC-SHA256`)، Cookies الجلسة، حماية CSRF، والحماية من المحاولات المتكررة.
- `shared/catalog.ts` — التحقق من الروابط والأقسام والمقالات وتنسيقها.
- `shared/handlers.ts` — معالجات مسارات الـ API و`/api/articles` و`sitemap.xml` و`robots.txt`.
- `public/admin.html` و`public/admin.css` و`public/admin.js` — واجهة لوحة التحكم العربية (`RTL`) على `/admin`.
- `server.ts` — خادم المعاينة المحلي الذي يستخدم نفس معالجات `shared/`.
