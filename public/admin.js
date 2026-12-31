(function () {
  'use strict';

  var ICON_OPTIONS = [
    ['layers', 'طبقات'],
    ['calculator', 'حساب'],
    ['book-open', 'كتاب'],
    ['calendar', 'تقويم'],
    ['trophy', 'جائزة'],
    ['brain', 'ذكاء'],
    ['spell-check', 'كلمات'],
    ['timer', 'مؤقت'],
    ['palette', 'ألوان'],
    ['languages', 'لغات'],
    ['shapes', 'أشكال'],
    ['layout', 'قالب'],
    ['image', 'صورة'],
    ['file-text', 'مستند'],
    ['bookmark', 'مفضلة'],
  ];

  var SOCIAL_ICON_OPTIONS = [
    ['layers', 'رابط'],
    ['layout', 'صفحة'],
    ['bookmark', 'حساب'],
    ['mail', 'بريد إلكتروني'],
  ];

  var ACCENT_LABELS = {
    violet: 'بنفسجي',
    navy: 'كحلي',
    emerald: 'زمردي',
    indigo: 'نيلي',
    slate: 'رمادي داكن',
  };

  var state = {
    requiresSetup: false,
    initialized: false,
    categories: [],
    apps: [],
    socials: [],
    articles: [],
    activeTab: 'apps',
    appFilter: 'all',
    appSearch: '',
    articleFilter: 'all',
    articleSearch: '',
    pendingConfirm: null,
  };

  var toastTimer = null;

  function $(id) {
    return document.getElementById(id);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === 'string') node.textContent = text;
    return node;
  }

  function isSafeHttpsUrl(raw) {
    if (typeof raw !== 'string') return false;
    try {
      var parsed = new URL(raw.trim());
      return parsed.protocol === 'https:' && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }

  function isSafeImageUrl(raw) {
    if (typeof raw !== 'string') return false;
    var trimmed = raw.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('/') && !trimmed.startsWith('//') && trimmed.indexOf('..') === -1) {
      return true;
    }
    return isSafeHttpsUrl(trimmed);
  }

  function showToast(message, isError) {
    var toast = $('toast');
    toast.textContent = message;
    toast.classList.remove('hidden', 'toast-error');
    if (isError) toast.classList.add('toast-error');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.add('hidden');
      toastTimer = null;
    }, 3400);
  }

  function populateSelect(selectEl, options) {
    while (selectEl.firstChild) selectEl.removeChild(selectEl.firstChild);
    options.forEach(function (pair) {
      var opt = document.createElement('option');
      opt.value = pair[0];
      opt.textContent = pair[1];
      selectEl.appendChild(opt);
    });
  }

  function apiFetch(url, options) {
    var opts = Object.assign({ credentials: 'same-origin', cache: 'no-store' }, options || {});
    opts.headers = Object.assign(
      {
        'Content-Type': 'application/json',
        'X-Requested-With': 'rawabeti-admin',
      },
      opts.headers || {}
    );
    return fetch(url, opts).then(function (res) {
      return res
        .json()
        .catch(function () {
          return {};
        })
        .then(function (data) {
          return { ok: res.ok, status: res.status, data: data };
        });
    });
  }

  function setScreen(name) {
    $('loading-screen').classList.toggle('hidden', name !== 'loading');
    $('login-screen').classList.toggle('hidden', name !== 'login');
    $('dashboard-screen').classList.toggle('hidden', name !== 'dashboard');
  }

  function configureAuthMode(requiresSetup) {
    state.requiresSetup = Boolean(requiresSetup);
    $('auth-subtitle').textContent = state.requiresSetup
      ? 'إعداد كلمة المرور الإدارية لأول مرة'
      : 'دخول محمي بكلمة مرور';
    $('auth-password-label').textContent = state.requiresSetup
      ? 'كلمة المرور الجديدة (8 أحرف فأكثر)'
      : 'كلمة المرور الإدارية';
    $('auth-password').setAttribute('autocomplete', state.requiresSetup ? 'new-password' : 'current-password');
    $('confirm-field').classList.toggle('hidden', !state.requiresSetup);
    $('setup-notice').classList.toggle('hidden', !state.requiresSetup);
    $('auth-submit').textContent = state.requiresSetup
      ? 'حفظ كلمة المرور والدخول'
      : 'دخول إلى لوحة التحكم';
  }

  function openModal(id) {
    $(id).classList.remove('hidden');
  }

  function closeModal(id) {
    $(id).classList.add('hidden');
    if (id === 'confirm-modal') state.pendingConfirm = null;
  }

  function showConfirm(message, onConfirm) {
    $('confirm-message').textContent = message;
    state.pendingConfirm = onConfirm;
    openModal('confirm-modal');
  }

  function isDummyUrl(raw) {
    if (typeof raw !== 'string') return false;
    var s = raw.trim().toLowerCase();
    return (
      s.indexOf('example.com') !== -1 ||
      s.indexOf('@username') !== -1 ||
      s.indexOf('in/username') !== -1 ||
      /\/username(?:[/?#]|$)/.test(s) ||
      /\/@username(?:[/?#]|$)/.test(s)
    );
  }

  function applyCatalogResponse(data) {
    state.initialized = Boolean(data.initialized);
    state.categories = Array.isArray(data.categories) ? data.categories : [];
    state.apps = (Array.isArray(data.apps) ? data.apps : []).filter(function (a) {
      return a && !isDummyUrl(a.url) && !isDummyUrl(a.displayUrl);
    });
    state.socials = (Array.isArray(data.socials) ? data.socials : []).filter(function (s) {
      return s && !isDummyUrl(s.url) && !isDummyUrl(s.handle);
    });
    state.articles = Array.isArray(data.articles) ? data.articles : [];
    renderAll();
  }

  function handleUnauthorized() {
    setScreen('login');
    $('auth-error').textContent = 'انتهت صلاحية الجلسة. يرجى تسجيل الدخول مرة أخرى.';
    $('auth-error').classList.remove('hidden');
  }

  function loadCatalog() {
    return apiFetch('/api/admin-manage-links', { method: 'GET' }).then(function (res) {
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) {
        showToast(res.data.error || 'تعذر تحميل البيانات من الخادم.', true);
        return;
      }
      applyCatalogResponse(res.data);
    });
  }

  function renderStats() {
    var publishedCount = state.apps.filter(function (a) {
      return a.status !== 'hidden';
    }).length;
    $('stat-apps').textContent = String(state.apps.length);
    $('stat-published').textContent = String(publishedCount);
    $('stat-hidden').textContent = String(state.apps.length - publishedCount);
    $('stat-categories').textContent = String(state.categories.length);
    var rawData = window.RAWABETI_DATA || {};
    var hasSeedItems =
      (Array.isArray(rawData.apps) && rawData.apps.length > 0) ||
      (Array.isArray(rawData.socials) && rawData.socials.length > 0);
    $('seed-banner').classList.toggle('hidden', state.initialized || !hasSeedItems);
  }

  function getCategoryTitle(catId) {
    var found = state.categories.find(function (c) {
      return c.id === catId;
    });
    return found && found.title ? found.title.ar : catId;
  }

  function createThumb(item) {
    var safe = isSafeImageUrl(item.imageUrl);
    if (!safe) {
      return el('div', 'item-thumb-fallback', (item.name && item.name.ar ? item.name.ar.charAt(0) : 'ت'));
    }
    var img = document.createElement('img');
    img.className = 'item-thumb';
    img.src = item.imageUrl.trim();
    img.alt = (item.name && item.name.ar) || '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', function () {
      var fallback = el('div', 'item-thumb-fallback', (item.name && item.name.ar ? item.name.ar.charAt(0) : 'ت'));
      if (img.parentNode) img.parentNode.replaceChild(fallback, img);
    });
    return img;
  }

  function renderApps() {
    var container = $('apps-list');
    while (container.firstChild) container.removeChild(container.firstChild);

    var q = state.appSearch.trim().toLowerCase();
    var filtered = state.apps.filter(function (item) {
      if (state.appFilter === 'published' && item.status === 'hidden') return false;
      if (state.appFilter === 'hidden' && item.status !== 'hidden') return false;
      if (state.appFilter === 'featured' && !item.featured) return false;
      if (!q) return true;
      var hay = [
        item.name && item.name.ar,
        item.name && item.name.en,
        item.description && item.description.ar,
        item.url,
      ]
        .join(' ')
        .toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    if (filtered.length === 0) {
      container.appendChild(
        el(
          'div',
          'empty-card',
          state.apps.length === 0
            ? 'لا توجد روابط بعد. اضغط "+ إضافة رابط جديد" لإضافة تطبيق أو إعلان.'
            : 'لا توجد روابط مطابقة للبحث أو التصفية.'
        )
      );
      return;
    }

    filtered.forEach(function (item) {
      var globalIdx = state.apps.findIndex(function (a) {
        return a.id === item.id;
      });
      var isHidden = item.status === 'hidden';
      var card = el('article', 'item-card' + (isHidden ? ' is-hidden' : ''));

      var main = el('div', 'item-main');
      main.appendChild(createThumb(item));

      var body = el('div', 'item-body');
      var meta = el('div', 'item-meta');
      meta.appendChild(el('span', isHidden ? 'meta-hid' : 'meta-pub', isHidden ? 'مخفي' : 'منشور'));
      if (item.featured) {
        meta.appendChild(el('span', 'sep', '·'));
        meta.appendChild(el('span', 'meta-feat', 'مميز'));
      }
      meta.appendChild(el('span', 'sep', '·'));
      meta.appendChild(el('span', 'meta-cat', getCategoryTitle(item.category)));

      body.appendChild(meta);
      body.appendChild(el('h3', 'item-title', (item.name && item.name.ar) || 'بدون اسم'));
      body.appendChild(el('p', 'item-desc', (item.description && item.description.ar) || ''));
      body.appendChild(el('p', 'item-url', item.url || ''));
      main.appendChild(body);
      card.appendChild(main);

      var actions = el('div', 'item-actions');

      var upBtn = el('button', 'btn btn-outline btn-sm', '↑');
      upBtn.type = 'button';
      upBtn.setAttribute('aria-label', 'تحريك للأعلى');
      upBtn.disabled = globalIdx <= 0;
      upBtn.addEventListener('click', function () {
        moveItem('app', state.apps, globalIdx, -1);
      });

      var downBtn = el('button', 'btn btn-outline btn-sm', '↓');
      downBtn.type = 'button';
      downBtn.setAttribute('aria-label', 'تحريك للأسفل');
      downBtn.disabled = globalIdx >= state.apps.length - 1;
      downBtn.addEventListener('click', function () {
        moveItem('app', state.apps, globalIdx, 1);
      });

      var featBtn = el(
        'button',
        'btn btn-sm ' + (item.featured ? 'btn-outline-active' : 'btn-outline'),
        item.featured ? 'إلغاء التمييز' : 'تمييز'
      );
      featBtn.type = 'button';
      featBtn.addEventListener('click', function () {
        quickUpdateApp(item, { featured: !item.featured }, item.featured ? 'تم إلغاء التمييز.' : 'تم تحديد التطبيق كمميز.');
      });

      var visBtn = el('button', 'btn btn-outline btn-sm', isHidden ? 'إظهار' : 'إخفاء');
      visBtn.type = 'button';
      visBtn.addEventListener('click', function () {
        quickUpdateApp(item, { status: isHidden ? 'published' : 'hidden' }, isHidden ? 'تم نشر التطبيق للزوار.' : 'تم إخفاء التطبيق عن الزوار.');
      });

      var editBtn = el('button', 'btn btn-outline btn-sm', 'تعديل');
      editBtn.type = 'button';
      editBtn.addEventListener('click', function () {
        openAppModal(item);
      });

      var delBtn = el('button', 'btn btn-outline-danger btn-sm', 'حذف');
      delBtn.type = 'button';
      delBtn.addEventListener('click', function () {
        showConfirm('هل تريد حذف "' + ((item.name && item.name.ar) || '') + '" نهائياً؟', function () {
          deleteEntity('app', { id: item.id }, 'تم حذف التطبيق بنجاح.');
        });
      });

      actions.appendChild(upBtn);
      actions.appendChild(downBtn);
      actions.appendChild(featBtn);
      actions.appendChild(visBtn);
      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      card.appendChild(actions);

      container.appendChild(card);
    });
  }

  function renderCategories() {
    var container = $('categories-list');
    while (container.firstChild) container.removeChild(container.firstChild);

    state.categories.forEach(function (cat, idx) {
      var isSocial = cat.kind === 'social' || cat.id === 'social';
      var count = isSocial
        ? state.socials.length
        : state.apps.filter(function (a) {
            return a.category === cat.id;
          }).length;

      var card = el('article', 'item-card');
      var main = el('div', 'item-main');
      var badge = el('div', 'item-thumb-fallback', String(idx + 1));
      main.appendChild(badge);

      var body = el('div', 'item-body');
      var meta = el('div', 'item-meta');
      meta.appendChild(el('span', 'meta-cat', ACCENT_LABELS[cat.accent] || cat.accent));
      meta.appendChild(el('span', 'sep', '·'));
      meta.appendChild(el('span', 'meta-pub', count + ' عنصر'));
      if (isSocial) {
        meta.appendChild(el('span', 'sep', '·'));
        meta.appendChild(el('span', 'meta-hid', 'قسم روابط شخصية'));
      }
      body.appendChild(meta);
      body.appendChild(el('h3', 'item-title', (cat.title && cat.title.ar) || cat.id));
      body.appendChild(el('p', 'item-desc', (cat.description && cat.description.ar) || ''));
      main.appendChild(body);
      card.appendChild(main);

      var actions = el('div', 'item-actions');

      var upBtn = el('button', 'btn btn-outline btn-sm', '↑');
      upBtn.type = 'button';
      upBtn.disabled = idx <= 0;
      upBtn.addEventListener('click', function () {
        moveItem('category', state.categories, idx, -1);
      });

      var downBtn = el('button', 'btn btn-outline btn-sm', '↓');
      downBtn.type = 'button';
      downBtn.disabled = idx >= state.categories.length - 1;
      downBtn.addEventListener('click', function () {
        moveItem('category', state.categories, idx, 1);
      });

      var editBtn = el('button', 'btn btn-outline btn-sm', 'تعديل');
      editBtn.type = 'button';
      editBtn.addEventListener('click', function () {
        openCategoryModal(cat);
      });

      actions.appendChild(upBtn);
      actions.appendChild(downBtn);
      actions.appendChild(editBtn);

      if (!isSocial) {
        var delBtn = el('button', 'btn btn-outline-danger btn-sm', 'حذف');
        delBtn.type = 'button';
        delBtn.addEventListener('click', function () {
          var msg =
            count > 0
              ? 'يحتوي قسم "' + cat.title.ar + '" على ' + count + ' تطبيق. سيتم نقلها تلقائياً إلى أول قسم متاح عند الحذف. هل تريد المتابعة؟'
              : 'هل تريد حذف قسم "' + cat.title.ar + '"؟';
          showConfirm(msg, function () {
            deleteEntity('category', { id: cat.id, confirmReassign: true }, 'تم حذف القسم بنجاح.');
          });
        });
        actions.appendChild(delBtn);
      }

      card.appendChild(actions);
      container.appendChild(card);
    });
  }

  function renderSocials() {
    var container = $('socials-list');
    while (container.firstChild) container.removeChild(container.firstChild);

    if (state.socials.length === 0) {
      container.appendChild(
        el(
          'div',
          'empty-card',
          'لا توجد روابط شخصية بعد.'
        )
      );
      return;
    }

    state.socials.forEach(function (item, idx) {
      var isHidden = item.status === 'hidden';
      var card = el('article', 'item-card' + (isHidden ? ' is-hidden' : ''));
      var main = el('div', 'item-main');
      main.appendChild(el('div', 'item-thumb-fallback', item.isEmail ? '@' : ((item.name && item.name.ar) || 'ر').charAt(0)));

      var body = el('div', 'item-body');
      var meta = el('div', 'item-meta');
      meta.appendChild(el('span', isHidden ? 'meta-hid' : 'meta-pub', isHidden ? 'مخفي' : 'منشور'));
      if (item.handle) {
        meta.appendChild(el('span', 'sep', '·'));
        meta.appendChild(el('span', 'meta-cat', item.handle));
      }
      body.appendChild(meta);
      body.appendChild(el('h3', 'item-title', (item.name && item.name.ar) || 'رابط'));
      body.appendChild(el('p', 'item-desc', (item.description && item.description.ar) || ''));
      body.appendChild(el('p', 'item-url', item.url || ''));
      main.appendChild(body);
      card.appendChild(main);

      var actions = el('div', 'item-actions');

      var upBtn = el('button', 'btn btn-outline btn-sm', '↑');
      upBtn.type = 'button';
      upBtn.disabled = idx <= 0;
      upBtn.addEventListener('click', function () {
        moveItem('social', state.socials, idx, -1);
      });

      var downBtn = el('button', 'btn btn-outline btn-sm', '↓');
      downBtn.type = 'button';
      downBtn.disabled = idx >= state.socials.length - 1;
      downBtn.addEventListener('click', function () {
        moveItem('social', state.socials, idx, 1);
      });

      var visBtn = el('button', 'btn btn-outline btn-sm', isHidden ? 'إظهار' : 'إخفاء');
      visBtn.type = 'button';
      visBtn.addEventListener('click', function () {
        apiFetch('/api/admin-manage-links', {
          method: 'PUT',
          body: JSON.stringify({
            entity: 'social',
            social: Object.assign({}, item, { status: isHidden ? 'published' : 'hidden' }),
          }),
        }).then(function (res) {
          if (res.status === 401) return handleUnauthorized();
          if (!res.ok) return showToast(res.data.error || 'تعذر التحديث.', true);
          applyCatalogResponse(res.data);
          showToast(isHidden ? 'تم إظهار الرابط.' : 'تم إخفاء الرابط.');
        });
      });

      var editBtn = el('button', 'btn btn-outline btn-sm', 'تعديل');
      editBtn.type = 'button';
      editBtn.addEventListener('click', function () {
        openSocialModal(item);
      });

      var delBtn = el('button', 'btn btn-outline-danger btn-sm', 'حذف');
      delBtn.type = 'button';
      delBtn.addEventListener('click', function () {
        showConfirm('هل تريد حذف رابط "' + item.name.ar + '"؟', function () {
          deleteEntity('social', { id: item.id }, 'تم حذف الرابط بنجاح.');
        });
      });

      actions.appendChild(upBtn);
      actions.appendChild(downBtn);
      actions.appendChild(visBtn);
      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      card.appendChild(actions);

      container.appendChild(card);
    });
  }

  function formatArticleDate(iso) {
    if (!iso) return '';
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  }

  function createArticleThumb(item) {
    var safe = isSafeImageUrl(item.imageUrl);
    if (!safe) {
      return el('div', 'item-thumb-fallback', (item.title ? item.title.charAt(0) : 'م'));
    }
    var img = document.createElement('img');
    img.className = 'item-thumb';
    img.src = item.imageUrl.trim();
    img.alt = item.title || '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', function () {
      var fallback = el('div', 'item-thumb-fallback', (item.title ? item.title.charAt(0) : 'م'));
      if (img.parentNode) img.parentNode.replaceChild(fallback, img);
    });
    return img;
  }

  function renderArticles() {
    var container = $('articles-list');
    if (!container) return;
    while (container.firstChild) container.removeChild(container.firstChild);

    var q = state.articleSearch.trim().toLowerCase();
    var filtered = state.articles.filter(function (item) {
      if (state.articleFilter === 'published' && item.status === 'hidden') return false;
      if (state.articleFilter === 'hidden' && item.status !== 'hidden') return false;
      if (!q) return true;
      var hay = [item.title, item.description, item.content, item.ctaText, item.ctaUrl]
        .join(' ')
        .toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    if (filtered.length === 0) {
      container.appendChild(
        el(
          'div',
          'empty-card',
          state.articles.length === 0
            ? 'لا توجد مقالات بعد. اكتب أول مقال من النموذج أعلاه ثم اضغط "نشر المقال".'
            : 'لا توجد مقالات مطابقة للبحث أو التصفية.'
        )
      );
      return;
    }

    filtered.forEach(function (item) {
      var isHidden = item.status === 'hidden';
      var card = el('article', 'item-card' + (isHidden ? ' is-hidden' : ''));

      var main = el('div', 'item-main');
      main.appendChild(createArticleThumb(item));

      var body = el('div', 'item-body');
      var meta = el('div', 'item-meta');
      meta.appendChild(el('span', isHidden ? 'meta-hid' : 'meta-pub', isHidden ? 'مخفي' : 'منشور'));
      var dateStr = formatArticleDate(item.createdAt);
      if (dateStr) {
        meta.appendChild(el('span', 'sep', '·'));
        meta.appendChild(el('span', 'meta-cat', dateStr));
      }
      body.appendChild(meta);
      body.appendChild(el('h3', 'item-title', item.title || 'بدون عنوان'));
      var summary = String(item.description || '').trim();
      if (!summary) {
        summary = String(item.content || '').replace(/\s+/g, ' ').trim();
      }
      if (summary.length > 150) summary = summary.slice(0, 150) + '…';
      body.appendChild(el('p', 'item-desc', summary));
      body.appendChild(el('p', 'item-url', '/articles/' + item.id));
      main.appendChild(body);
      card.appendChild(main);

      var actions = el('div', 'item-actions');

      if (!isHidden) {
        var viewLink = document.createElement('a');
        viewLink.className = 'btn btn-outline btn-sm';
        viewLink.href = '/articles/' + encodeURIComponent(item.id);
        viewLink.target = '_blank';
        viewLink.rel = 'noopener noreferrer';
        viewLink.textContent = 'عرض';
        actions.appendChild(viewLink);
      }

      var visBtn = el('button', 'btn btn-outline btn-sm', isHidden ? 'نشر' : 'إخفاء');
      visBtn.type = 'button';
      visBtn.addEventListener('click', function () {
        quickUpdateArticle(
          item,
          { status: isHidden ? 'published' : 'hidden' },
          isHidden ? 'تم نشر المقال للزوار.' : 'تم إخفاء المقال عن الزوار.'
        );
      });

      var editBtn = el('button', 'btn btn-outline btn-sm', 'تعديل');
      editBtn.type = 'button';
      editBtn.addEventListener('click', function () {
        loadArticleIntoForm(item);
      });

      var delBtn = el('button', 'btn btn-outline-danger btn-sm', 'حذف');
      delBtn.type = 'button';
      delBtn.addEventListener('click', function () {
        showConfirm('هل تريد حذف المقال "' + (item.title || '') + '" نهائياً؟', function () {
          deleteArticle(item.id);
        });
      });

      actions.appendChild(visBtn);
      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      card.appendChild(actions);

      container.appendChild(card);
    });
  }

  function renderAll() {
    renderStats();
    renderApps();
    renderArticles();
    renderCategories();
    renderSocials();
  }

  function populateAppCategoriesSelect(selectedId) {
    var appCats = state.categories.filter(function (c) {
      return c.kind !== 'social' && c.id !== 'social';
    });
    if (appCats.length === 0) {
      appCats = [
        { id: 'apps', title: { ar: 'تطبيقاتي' } },
        { id: 'ads', title: { ar: 'إعلاناتي' } },
      ];
    }
    populateSelect(
      $('app-category'),
      appCats.map(function (c) {
        if (c.id === 'apps') return [c.id, 'تطبيق (يظهر في قسم تطبيقاتي)'];
        if (c.id === 'ads') return [c.id, 'إعلان (يظهر في قسم إعلاناتي)'];
        return [c.id, (c.title && c.title.ar) || c.id];
      })
    );
    if (selectedId) $('app-category').value = selectedId;
  }

  function openAppModal(item) {
    populateAppCategoriesSelect(item ? item.category : 'apps');
    $('app-form-error').classList.add('hidden');
    $('app-modal-title').textContent = item ? 'تعديل الرابط' : 'إضافة رابط جديد';
    $('app-id').value = item ? item.id : '';
    $('app-name-ar').value = item && item.name ? item.name.ar : '';
    $('app-name-en').value = item && item.name && item.name.en !== item.name.ar ? item.name.en : '';
    $('app-desc-ar').value = item && item.description ? item.description.ar : '';
    $('app-desc-en').value =
      item && item.description && item.description.en !== item.description.ar ? item.description.en : '';
    $('app-url').value = item ? item.url || '' : '';
    $('app-image').value = item ? item.imageUrl || '' : '';
    $('app-icon').value = item && item.icon ? item.icon : 'layers';
    $('app-status').value = item && item.status === 'hidden' ? 'hidden' : 'published';
    $('app-featured').checked = Boolean(item && item.featured);
    openModal('app-modal');
  }

  function openCategoryModal(cat) {
    $('cat-form-error').classList.add('hidden');
    $('category-modal-title').textContent = cat ? 'تعديل القسم' : 'إضافة قسم جديد';
    $('cat-id').value = cat ? cat.id : '';
    $('cat-title-ar').value = cat && cat.title ? cat.title.ar : '';
    $('cat-title-en').value = cat && cat.title && cat.title.en !== cat.title.ar ? cat.title.en : '';
    $('cat-short-ar').value = cat && cat.shortTitle ? cat.shortTitle.ar : '';
    $('cat-accent').value = cat && cat.accent ? cat.accent : 'violet';
    $('cat-desc-ar').value = cat && cat.description ? cat.description.ar : '';
    openModal('category-modal');
  }

  function openSocialModal(item) {
    $('social-form-error').classList.add('hidden');
    $('social-modal-title').textContent = item ? 'تعديل الرابط الشخصي' : 'إضافة رابط شخصي';
    $('social-id').value = item ? item.id : '';
    $('social-name-ar').value = item && item.name ? item.name.ar : '';
    $('social-handle').value = item ? item.handle || '' : '';
    $('social-url').value = item ? item.url || '' : '';
    $('social-desc-ar').value = item && item.description ? item.description.ar : '';
    $('social-icon').value = item && item.icon ? item.icon : 'mail';
    $('social-status').value = item && item.status === 'hidden' ? 'hidden' : 'published';
    $('social-is-email').checked = Boolean(item && item.isEmail);
    openModal('social-modal');
  }

  function resetArticleForm() {
    $('article-form-error').classList.add('hidden');
    $('article-form-title').textContent = 'كتابة مقال جديد';
    $('article-id').value = '';
    $('article-title').value = '';
    $('article-desc').value = '';
    $('article-content').value = '';
    $('article-image').value = '';
    $('article-cta-url').value = '';
    $('article-cta-text').value = '';
    $('article-status').value = 'published';
    $('article-save-btn').textContent = 'نشر المقال';
    $('article-cancel-btn').classList.add('hidden');
  }

  function loadArticleIntoForm(item) {
    $('article-form-error').classList.add('hidden');
    $('article-form-title').textContent = 'تعديل المقال';
    $('article-id').value = item ? item.id : '';
    $('article-title').value = item ? item.title || '' : '';
    $('article-desc').value = item ? item.description || '' : '';
    $('article-content').value = item ? item.content || '' : '';
    $('article-image').value = item ? item.imageUrl || '' : '';
    $('article-cta-url').value = item ? item.ctaUrl || '' : '';
    $('article-cta-text').value = item ? item.ctaText || '' : '';
    $('article-status').value = item && item.status === 'hidden' ? 'hidden' : 'published';
    $('article-save-btn').textContent = 'حفظ التعديلات';
    $('article-cancel-btn').classList.remove('hidden');
    var composer = $('article-composer');
    if (composer && composer.scrollIntoView) {
      composer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function quickUpdateArticle(item, patch, successMsg) {
    apiFetch('/api/articles/' + encodeURIComponent(item.id), {
      method: 'PUT',
      body: JSON.stringify({
        article: Object.assign({}, item, patch, { id: item.id }),
      }),
    }).then(function (res) {
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) return showToast(res.data.error || 'تعذر تنفيذ التحديث.', true);
      applyCatalogResponse(res.data);
      showToast(successMsg);
    });
  }

  function deleteArticle(id) {
    apiFetch('/api/articles/' + encodeURIComponent(id), {
      method: 'DELETE',
      body: JSON.stringify({ id: id }),
    }).then(function (res) {
      closeModal('confirm-modal');
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) return showToast(res.data.error || 'تعذر الحذف.', true);
      if ($('article-id').value === id) {
        resetArticleForm();
      }
      applyCatalogResponse(res.data);
      showToast('تم حذف المقال بنجاح.');
    });
  }

  function quickUpdateApp(item, patch, successMsg) {
    apiFetch('/api/admin-manage-links', {
      method: 'PUT',
      body: JSON.stringify({
        entity: 'app',
        app: Object.assign({}, item, patch, { id: item.id }),
      }),
    }).then(function (res) {
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) return showToast(res.data.error || 'تعذر تنفيذ التحديث.', true);
      applyCatalogResponse(res.data);
      showToast(successMsg);
    });
  }

  function moveItem(entity, list, index, dir) {
    var target = index + dir;
    if (target < 0 || target >= list.length) return;
    var next = list.slice();
    var moved = next.splice(index, 1)[0];
    next.splice(target, 0, moved);

    apiFetch('/api/admin-manage-links', {
      method: 'PUT',
      body: JSON.stringify({
        entity: entity,
        action: 'reorder',
        orderedIds: next.map(function (item) {
          return item.id;
        }),
      }),
    }).then(function (res) {
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) return showToast(res.data.error || 'تعذر تحديث الترتيب.', true);
      applyCatalogResponse(res.data);
      showToast('تم تحديث الترتيب وحفظه.');
    });
  }

  function deleteEntity(entity, payload, successMsg) {
    apiFetch('/api/admin-manage-links', {
      method: 'DELETE',
      body: JSON.stringify(Object.assign({ entity: entity }, payload)),
    }).then(function (res) {
      closeModal('confirm-modal');
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) return showToast(res.data.error || 'تعذر الحذف.', true);
      applyCatalogResponse(res.data);
      showToast(successMsg);
    });
  }

  function wireEvents() {
    populateSelect($('app-icon'), ICON_OPTIONS);
    populateSelect($('social-icon'), SOCIAL_ICON_OPTIONS);

    $('toggle-password').addEventListener('click', function () {
      var input = $('auth-password');
      var showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      $('auth-confirm').type = showing ? 'password' : 'text';
      this.textContent = showing ? 'إظهار' : 'إخفاء';
    });

    $('auth-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errBox = $('auth-error');
      errBox.classList.add('hidden');
      var pw = $('auth-password').value.trim();
      var confirmPw = $('auth-confirm').value.trim();

      if (!pw) {
        errBox.textContent = 'يرجى إدخال كلمة المرور.';
        errBox.classList.remove('hidden');
        return;
      }
      if (state.requiresSetup) {
        if (pw.length < 8) {
          errBox.textContent = 'يجب أن لا تقل كلمة المرور عن 8 أحرف.';
          errBox.classList.remove('hidden');
          return;
        }
        if (pw !== confirmPw) {
          errBox.textContent = 'كلمتا المرور غير متطابقتين.';
          errBox.classList.remove('hidden');
          return;
        }
      }

      var submitBtn = $('auth-submit');
      submitBtn.disabled = true;
      apiFetch('/api/admin-login', {
        method: 'POST',
        body: JSON.stringify({
          action: state.requiresSetup ? 'setup' : 'login',
          password: pw,
        }),
      })
        .then(function (res) {
          if (!res.ok) {
            errBox.textContent = res.data.error || 'فشل تسجيل الدخول.';
            errBox.classList.remove('hidden');
            return;
          }
          $('auth-password').value = '';
          $('auth-confirm').value = '';
          configureAuthMode(false);
          setScreen('dashboard');
          return loadCatalog();
        })
        .catch(function () {
          errBox.textContent = 'تعذر الاتصال بخادم المصادقة.';
          errBox.classList.remove('hidden');
        })
        .finally(function () {
          submitBtn.disabled = false;
        });
    });

    $('logout-btn').addEventListener('click', function () {
      apiFetch('/api/admin-logout', { method: 'POST' }).finally(function () {
        state.apps = [];
        state.socials = [];
        state.articles = [];
        setScreen('login');
        showToast('تم تسجيل الخروج بأمان.');
      });
    });

    $('seed-btn').addEventListener('click', function () {
      var btn = $('seed-btn');
      btn.disabled = true;
      var rawData = window.RAWABETI_DATA || {};
      apiFetch('/api/admin-manage-links', {
        method: 'POST',
        body: JSON.stringify({
          action: 'seed',
          categories: rawData.categories || [],
          apps: rawData.apps || [],
          socials: rawData.socials || [],
        }),
      })
        .then(function (res) {
          if (res.status === 401) return handleUnauthorized();
          if (!res.ok) return showToast(res.data.error || 'تعذر استيراد البيانات.', true);
          applyCatalogResponse(res.data);
          showToast('تم استيراد جميع الأقسام والتطبيقات إلى المخزن المشترك.');
        })
        .finally(function () {
          btn.disabled = false;
        });
    });

    // Tabs
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tab = btn.getAttribute('data-tab');
        state.activeTab = tab;
        document.querySelectorAll('.tab-btn').forEach(function (b) {
          var active = b.getAttribute('data-tab') === tab;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        $('tab-apps').classList.toggle('hidden', tab !== 'apps');
        $('tab-articles').classList.toggle('hidden', tab !== 'articles');
        $('tab-categories').classList.toggle('hidden', tab !== 'categories');
        $('tab-socials').classList.toggle('hidden', tab !== 'socials');
      });
    });

    // Filters
    document.querySelectorAll('.filter-btn[data-app-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.appFilter = btn.getAttribute('data-app-filter');
        document.querySelectorAll('.filter-btn[data-app-filter]').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderApps();
      });
    });

    document.querySelectorAll('.article-filter-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.articleFilter = btn.getAttribute('data-article-filter');
        document.querySelectorAll('.article-filter-btn').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderArticles();
      });
    });

    $('apps-search').addEventListener('input', function (e) {
      state.appSearch = e.target.value || '';
      renderApps();
    });

    $('articles-search').addEventListener('input', function (e) {
      state.articleSearch = e.target.value || '';
      renderArticles();
    });

    $('add-app-btn').addEventListener('click', function () {
      openAppModal(null);
    });

    $('article-cancel-btn').addEventListener('click', function () {
      resetArticleForm();
    });

    $('add-category-btn').addEventListener('click', function () {
      openCategoryModal(null);
    });

    $('add-social-btn').addEventListener('click', function () {
      openSocialModal(null);
    });

    // Modal close buttons
    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.getAttribute('data-close-modal'));
      });
    });

    document.querySelectorAll('.modal').forEach(function (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeModal(modal.id);
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        ['confirm-modal', 'app-modal', 'category-modal', 'social-modal'].forEach(function (id) {
          if ($(id) && !$(id).classList.contains('hidden')) closeModal(id);
        });
      }
    });

    $('confirm-yes-btn').addEventListener('click', function () {
      if (typeof state.pendingConfirm === 'function') {
        var fn = state.pendingConfirm;
        state.pendingConfirm = null;
        fn();
      }
    });

    // App form submit
    $('app-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errBox = $('app-form-error');
      errBox.classList.add('hidden');
      var nameAr = $('app-name-ar').value.trim();
      var descAr = $('app-desc-ar').value.trim();
      var url = $('app-url').value.trim();
      var imageUrl = $('app-image').value.trim();

      if (!nameAr) {
        errBox.textContent = 'يرجى إدخال اسم الرابط.';
        errBox.classList.remove('hidden');
        return;
      }
      if (!isSafeHttpsUrl(url)) {
        errBox.textContent = 'يجب أن يبدأ رابط التطبيق بـ https:// فقط.';
        errBox.classList.remove('hidden');
        return;
      }
      if (imageUrl && !isSafeImageUrl(imageUrl)) {
        errBox.textContent = 'رابط الصورة يجب أن يبدأ بـ https:// أو يكون مساراً محلياً صحيحاً.';
        errBox.classList.remove('hidden');
        return;
      }

      var id = $('app-id').value.trim();
      var payload = {
        entity: 'app',
        app: {
          id: id || undefined,
          name: { ar: nameAr, en: $('app-name-en').value.trim() || nameAr },
          description: { ar: descAr, en: $('app-desc-en').value.trim() || descAr },
          url: url,
          imageUrl: imageUrl,
          category: $('app-category').value,
          icon: $('app-icon').value,
          status: $('app-status').value,
          featured: $('app-featured').checked,
          isConfigured: true,
        },
      };

      var saveBtn = $('app-save-btn');
      saveBtn.disabled = true;
      apiFetch('/api/admin-manage-links', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })
        .then(function (res) {
          if (res.status === 401) return handleUnauthorized();
          if (!res.ok) {
            errBox.textContent = res.data.error || 'تعذر حفظ التطبيق.';
            errBox.classList.remove('hidden');
            return;
          }
          closeModal('app-modal');
          applyCatalogResponse(res.data);
          showToast(id ? 'تم تحديث التطبيق ونشره فوراً.' : 'تمت إضافة التطبيق ونشره فوراً.');
        })
        .finally(function () {
          saveBtn.disabled = false;
        });
    });

    // Category form submit
    $('category-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errBox = $('cat-form-error');
      errBox.classList.add('hidden');
      var titleAr = $('cat-title-ar').value.trim();
      if (!titleAr) {
        errBox.textContent = 'يرجى إدخال اسم القسم.';
        errBox.classList.remove('hidden');
        return;
      }

      var id = $('cat-id').value.trim();
      var payload = {
        entity: 'category',
        category: {
          id: id || undefined,
          title: { ar: titleAr, en: $('cat-title-en').value.trim() || titleAr },
          shortTitle: {
            ar: $('cat-short-ar').value.trim() || titleAr,
            en: $('cat-title-en').value.trim() || titleAr,
          },
          description: {
            ar: $('cat-desc-ar').value.trim(),
            en: $('cat-desc-ar').value.trim(),
          },
          accent: $('cat-accent').value,
        },
      };

      var saveBtn = $('cat-save-btn');
      saveBtn.disabled = true;
      apiFetch('/api/admin-manage-links', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })
        .then(function (res) {
          if (res.status === 401) return handleUnauthorized();
          if (!res.ok) {
            errBox.textContent = res.data.error || 'تعذر حفظ القسم.';
            errBox.classList.remove('hidden');
            return;
          }
          closeModal('category-modal');
          applyCatalogResponse(res.data);
          showToast(id ? 'تم تحديث القسم بنجاح.' : 'تمت إضافة القسم بنجاح.');
        })
        .finally(function () {
          saveBtn.disabled = false;
        });
    });

    // Article form submit
    $('article-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errBox = $('article-form-error');
      errBox.classList.add('hidden');

      var title = $('article-title').value.trim();
      var description = $('article-desc').value.trim();
      var imageUrl = $('article-image').value.trim();
      var content = $('article-content').value.trim();
      var ctaUrl = $('article-cta-url').value.trim();
      var ctaText = $('article-cta-text').value.trim();
      var status = $('article-status').value === 'hidden' ? 'hidden' : 'published';

      if (!title) {
        errBox.textContent = 'يرجى إدخال عنوان المقال.';
        errBox.classList.remove('hidden');
        return;
      }
      if (!content) {
        errBox.textContent = 'يرجى إدخال نص المقال كامل.';
        errBox.classList.remove('hidden');
        return;
      }
      if (imageUrl && !isSafeImageUrl(imageUrl)) {
        errBox.textContent = 'رابط صورة المقال يجب أن يبدأ بـ https:// أو يكون مساراً محلياً صحيحاً.';
        errBox.classList.remove('hidden');
        return;
      }
      if (ctaUrl && !isSafeHttpsUrl(ctaUrl)) {
        errBox.textContent = 'رابط الإحالة يجب أن يبدأ بـ https:// فقط.';
        errBox.classList.remove('hidden');
        return;
      }

      var id = $('article-id').value.trim();
      var payload = {
        article: {
          id: id || undefined,
          title: title,
          description: description,
          imageUrl: imageUrl,
          content: content,
          ctaUrl: ctaUrl,
          ctaText: ctaText,
          status: status,
        },
      };

      var endpoint = id ? '/api/articles/' + encodeURIComponent(id) : '/api/articles';
      var saveBtn = $('article-save-btn');
      saveBtn.disabled = true;
      apiFetch(endpoint, {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })
        .then(function (res) {
          if (res.status === 401) return handleUnauthorized();
          if (!res.ok) {
            errBox.textContent = res.data.error || 'تعذر حفظ المقال.';
            errBox.classList.remove('hidden');
            return;
          }
          resetArticleForm();
          applyCatalogResponse(res.data);
          showToast(id ? 'تم تحديث المقال بنجاح.' : 'تم نشر المقال بنجاح.');
        })
        .finally(function () {
          saveBtn.disabled = false;
        });
    });

    // Social form submit
    $('social-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errBox = $('social-form-error');
      errBox.classList.add('hidden');
      var nameAr = $('social-name-ar').value.trim();
      var url = $('social-url').value.trim();
      var isEmail = $('social-is-email').checked;

      if (!nameAr || !url) {
        errBox.textContent = 'يرجى إدخال اسم المنصة والرابط.';
        errBox.classList.remove('hidden');
        return;
      }

      var id = $('social-id').value.trim();
      var payload = {
        entity: 'social',
        social: {
          id: id || undefined,
          name: { ar: nameAr, en: nameAr },
          handle: $('social-handle').value.trim(),
          url: url,
          description: {
            ar: $('social-desc-ar').value.trim() || nameAr,
            en: $('social-desc-ar').value.trim() || nameAr,
          },
          icon: $('social-icon').value,
          status: $('social-status').value,
          isEmail: isEmail,
          isConfigured: true,
        },
      };

      var saveBtn = $('social-save-btn');
      saveBtn.disabled = true;
      apiFetch('/api/admin-manage-links', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })
        .then(function (res) {
          if (res.status === 401) return handleUnauthorized();
          if (!res.ok) {
            errBox.textContent = res.data.error || 'تعذر حفظ الرابط.';
            errBox.classList.remove('hidden');
            return;
          }
          closeModal('social-modal');
          applyCatalogResponse(res.data);
          showToast(id ? 'تم تحديث الرابط الشخصي.' : 'تمت إضافة الرابط الشخصي.');
        })
        .finally(function () {
          saveBtn.disabled = false;
        });
    });
  }

  function init() {
    wireEvents();
    apiFetch('/api/admin-login', { method: 'GET' })
      .then(function (res) {
        if (!res.ok) {
          setScreen('login');
          $('auth-error').textContent = 'تعذر الاتصال بخادم المصادقة.';
          $('auth-error').classList.remove('hidden');
          return;
        }
        configureAuthMode(res.data.requiresSetup);
        if (res.data.authenticated) {
          setScreen('dashboard');
          return loadCatalog();
        }
        setScreen('login');
      })
      .catch(function () {
        setScreen('login');
        $('auth-error').textContent = 'تعذر الاتصال بالخادم حالياً.';
        $('auth-error').classList.remove('hidden');
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
