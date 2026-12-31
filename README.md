# روابطي | My Links

**كل تطبيقاتي وروابطي في مكان واحد.**

منصة عربية سريعة وقابلة للتثبيت كتطبيق (PWA) تجمع التطبيقات والمشاريع والروابط الشخصية والمقالات، مع **لوحة تحكم سرية عربية بالكامل على `/admin`** تعمل عبر **Cloudflare Workers (`worker.ts`)** ومخزن **Cloudflare KV (`DATA`)** لتحديث التطبيقات والأقسام والمقالات وروابط التواصل فوراً لجميع الزوار.

## إعداد Cloudflare Workers و KV

1. أنشئ مساحة KV من لوحة Cloudflare:
   **Storage & Databases → KV → Create a namespace** (مثلاً باسم `rawabeti-data`).
2. اربط المساحة بالـ Worker باسم **`alnile-academy-links`**:
   **Workers & Pages → alnile-academy-links → Settings → Bindings → Add → KV Namespace**
   - Variable name: **`DATA`**
   - KV namespace: المساحة التي أنشأتها.
3. أعد نشر الـ Worker (`wrangler deploy` أو عبر ربط GitHub).
4. افتح لوحة التحكم عبر:
   `https://your-worker.workers.dev/admin`

> في أول دخول إلى `/admin`، ستظهر شاشة تعيين كلمة مرور جديدة لمرة واحدة (8 أحرف فأكثر)، وتُحفظ مشفّرة (`PBKDF2-SHA256`) داخل مخزن KV (`DATA`). ويمكن أيضاً ضبط `ADMIN_PASSWORD` أو `SESSION_SECRET` كمتغيرات سرية في إعدادات Cloudflare Workers.

## ملفات المشروع

- `worker.ts` — نقطة دخول Cloudflare Worker لخدمة الملفات الثابتة ومسارات `/api/*` و`/admin` و`/articles` و`/sitemap.xml` و`/robots.txt`.
- `wrangler.toml` — إعدادات نشر Worker (`alnile-academy-links`) وربط الملفات الثابتة (`./dist`) وKV (`DATA`).
- `shared/auth.ts` — المصادقة بـ Web Crypto (`PBKDF2-SHA256` و`HMAC-SHA256`)، Cookies الجلسة، حماية CSRF، والحماية من المحاولات المتكررة.
- `shared/catalog.ts` — التحقق من الروابط والأقسام والمقالات وتنسيقها.
- `shared/handlers.ts` — معالجات مسارات الـ API و`sitemap.xml` و`robots.txt` ووسوم SEO لصفحات المقالات.
- `shared/seo.ts` — توليد وسوم `title` و`meta description` وOpen Graph وخريطة الموقع و`robots.txt`.
- `public/admin.html` و`public/admin.css` و`public/admin.js` — واجهة لوحة التحكم العربية (`RTL`) على `/admin`.
- `server.ts` — خادم المعاينة المحلي الذي يستخدم نفس معالجات `shared/`.
