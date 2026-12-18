import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { APP_LINKS, CATEGORIES } from '../data/links';
import { AppIconKey, AppLinkItem, AppStatus, CategoryId } from '../types';
import { isSafeHttpsUrl, isSafeImageUrl } from '../utils/security';
import { AppIcon, BrandMark } from './BrandMark';

interface AdminPanelProps {
  onExit: () => void;
  onPublicDataChanged: () => void;
}

type AdminFilter = 'all' | 'published' | 'hidden' | 'featured';

const ADMIN_CATEGORIES: { id: Exclude<CategoryId, 'social'>; label: string }[] = [
  { id: 'educational', label: 'تطبيقاتي التعليمية' },
  { id: 'games', label: 'الألعاب والاختبارات' },
  { id: 'kids', label: 'تطبيقات الأطفال والتلوين' },
  { id: 'websites', label: 'المواقع والمشاريع' },
];

const ICON_OPTIONS: { key: AppIconKey; label: string }[] = [
  { key: 'layers', label: 'طبقات' },
  { key: 'calculator', label: 'حساب' },
  { key: 'book-open', label: 'كتاب' },
  { key: 'calendar', label: 'تقويم' },
  { key: 'trophy', label: 'جائزة' },
  { key: 'brain', label: 'ذكاء' },
  { key: 'spell-check', label: 'كلمات' },
  { key: 'timer', label: 'مؤقت' },
  { key: 'palette', label: 'ألوان' },
  { key: 'languages', label: 'لغات' },
  { key: 'shapes', label: 'أشكال' },
  { key: 'layout', label: 'قالب' },
  { key: 'image', label: 'صورة' },
  { key: 'file-text', label: 'مستند' },
  { key: 'bookmark', label: 'مفضلة' },
];

function AdminThumb({
  imageUrl,
  alt,
  icon,
}: {
  imageUrl?: string;
  alt: string;
  icon: AppIconKey;
}) {
  const [failed, setFailed] = useState(false);
  const safeSrc = isSafeImageUrl(imageUrl);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  if (safeSrc && !failed) {
    return (
      <img
        src={safeSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
      />
    );
  }
  return (
    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0F172A] to-[#5B21B6] text-white flex items-center justify-center shrink-0">
      <AppIcon name={icon} className="w-5 h-5" />
    </div>
  );
}

interface FormState {
  id: string | null;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  url: string;
  imageUrl: string;
  icon: AppIconKey;
  category: Exclude<CategoryId, 'social'>;
  featured: boolean;
  status: AppStatus;
}

const EMPTY_FORM: FormState = {
  id: null,
  nameAr: '',
  nameEn: '',
  descriptionAr: '',
  descriptionEn: '',
  url: '',
  imageUrl: '',
  icon: 'layers',
  category: 'educational',
  featured: false,
  status: 'published',
};

export function AdminPanel({ onExit, onPublicDataChanged }: AdminPanelProps) {
  // Keep session token strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [requiresSetup, setRequiresSetup] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [apps, setApps] = useState<AppLinkItem[]>([]);
  const [initialized, setInitialized] = useState(true);
  const [loadingApps, setLoadingApps] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [filter, setFilter] = useState<AdminFilter>('all');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AppLinkItem | null>(null);

  const notifyTimerRef = useRef<number | null>(null);

  const notify = useCallback((type: 'ok' | 'err', text: string) => {
    setStatusMessage({ type, text });
    if (notifyTimerRef.current !== null) {
      window.clearTimeout(notifyTimerRef.current);
    }
    notifyTimerRef.current = window.setTimeout(() => {
      setStatusMessage((prev) => (prev?.text === text ? null : prev));
      notifyTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (notifyTimerRef.current !== null) {
        window.clearTimeout(notifyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!formOpen && !deleteTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (deleteTarget) setDeleteTarget(null);
        else if (formOpen) setFormOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, formOpen]);

  const handleUnauthorized = useCallback(() => {
    setToken(null);
    setApps([]);
    setFormOpen(false);
    setDeleteTarget(null);
    setAuthError('انتهت صلاحية الجلسة. يرجى تسجيل الدخول مرة أخرى.');
  }, []);

  const authHeaders = useCallback(
    (activeToken: string | null) => ({
      'Content-Type': 'application/json',
      ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
    }),
    []
  );

  // Check auth configuration state on mount
  useEffect(() => {
    let active = true;
    fetch('/api/auth', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setRequiresSetup(Boolean(data?.requiresSetup));
      })
      .catch(() => {
        if (!active) return;
        setAuthError('تعذر الاتصال بخادم المصادقة. تأكد من تشغيل Netlify Functions.');
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchAdminApps = useCallback(
    async (activeToken: string) => {
      setLoadingApps(true);
      try {
        const res = await fetch('/api/admin-apps', {
          cache: 'no-store',
          headers: authHeaders(activeToken),
        });
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          notify('err', data?.error || 'تعذر تحميل التطبيقات.');
          return;
        }
        setInitialized(Boolean(data?.initialized));
        setApps(Array.isArray(data?.apps) ? data.apps : []);
      } catch {
        notify('err', 'تعذر الاتصال بمخزن البيانات.');
      } finally {
        setLoadingApps(false);
      }
    },
    [authHeaders, handleUnauthorized, notify]
  );

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!password.trim()) {
      setAuthError('يرجى إدخال كلمة المرور.');
      return;
    }

    if (requiresSetup) {
      if (password.trim().length < 8) {
        setAuthError('يجب أن لا تقل كلمة المرور عن 8 أحرف.');
        return;
      }
      if (password !== confirmPassword) {
        setAuthError('كلمتا المرور غير متطابقتين.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: requiresSetup ? 'setup' : 'login',
          password: password.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.token) {
        setAuthError(data?.error || 'فشل تسجيل الدخول.');
        return;
      }
      setToken(data.token);
      setRequiresSetup(false);
      setPassword('');
      setConfirmPassword('');
      await fetchAdminApps(data.token);
    } catch {
      setAuthError('تعذر الاتصال بالخادم. حاول مرة أخرى.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
    } catch {
      // ignore network error on logout
    }
    setToken(null);
    setApps([]);
    setFormOpen(false);
    setDeleteTarget(null);
  };

  const handleSeedFromLinks = async () => {
    if (!token) return;
    setBusyId('seed');
    try {
      const res = await fetch('/api/admin-apps', {
        method: 'POST',
        headers: authHeaders(token),
        body: JSON.stringify({ action: 'seed', apps: APP_LINKS }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        notify('err', data?.error || 'تعذر استيراد التطبيقات.');
        return;
      }
      setApps(Array.isArray(data?.apps) ? data.apps : []);
      setInitialized(true);
      onPublicDataChanged();
      notify('ok', 'تم استيراد جميع التطبيقات إلى المخزن المشترك بنجاح.');
    } catch {
      notify('err', 'تعذر الاتصال بالخادم.');
    } finally {
      setBusyId(null);
    }
  };

  const openCreateForm = () => {
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (item: AppLinkItem) => {
    const validCat = ADMIN_CATEGORIES.some((c) => c.id === item.category)
      ? (item.category as Exclude<CategoryId, 'social'>)
      : 'educational';
    setForm({
      id: item.id,
      nameAr: item.name.ar,
      nameEn: item.name.en === item.name.ar ? '' : item.name.en,
      descriptionAr: item.description.ar,
      descriptionEn: item.description.en === item.description.ar ? '' : item.description.en,
      url: item.url,
      imageUrl: item.imageUrl || '',
      icon: item.icon || 'layers',
      category: validCat,
      featured: Boolean(item.featured),
      status: item.status === 'hidden' ? 'hidden' : 'published',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveForm = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setFormError(null);

    const nameAr = form.nameAr.trim();
    const descAr = form.descriptionAr.trim();
    const url = form.url.trim();
    const rawImg = form.imageUrl.trim();

    if (!nameAr) {
      setFormError('يرجى إدخال اسم التطبيق.');
      return;
    }
    if (!descAr) {
      setFormError('يرجى إدخال وصف التطبيق.');
      return;
    }
    if (!isSafeHttpsUrl(url)) {
      setFormError('يجب أن يبدأ رابط التطبيق بـ https:// فقط.');
      return;
    }
    if (rawImg && !isSafeImageUrl(rawImg)) {
      setFormError('رابط الصورة يجب أن يبدأ بـ https:// أو يكون مساراً محلياً صحيحاً.');
      return;
    }

    setSavingForm(true);
    try {
      const payload = {
        id: form.id || undefined,
        name: { ar: nameAr, en: form.nameEn.trim() || nameAr },
        description: { ar: descAr, en: form.descriptionEn.trim() || descAr },
        url,
        imageUrl: rawImg,
        icon: form.icon,
        category: form.category,
        featured: form.featured,
        status: form.status,
        isConfigured: true,
      };

      const res = await fetch('/api/admin-apps', {
        method: form.id ? 'PUT' : 'POST',
        headers: authHeaders(token),
        body: JSON.stringify({ app: payload }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setFormError(data?.error || 'تعذر حفظ التطبيق.');
        return;
      }
      setApps(Array.isArray(data?.apps) ? data.apps : []);
      setInitialized(true);
      setFormOpen(false);
      onPublicDataChanged();
      notify('ok', form.id ? 'تم حفظ التعديلات ونشرها.' : 'تمت إضافة التطبيق وحفظه بنجاح.');
    } catch {
      setFormError('حدث خطأ أثناء الاتصال بالخادم.');
    } finally {
      setSavingForm(false);
    }
  };

  const handleQuickUpdate = async (item: AppLinkItem, patch: Partial<AppLinkItem>, msg: string) => {
    if (!token) return;
    setBusyId(item.id);
    try {
      const res = await fetch('/api/admin-apps', {
        method: 'PUT',
        headers: authHeaders(token),
        body: JSON.stringify({ app: { ...item, ...patch, id: item.id } }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        notify('err', data?.error || 'تعذر تنفيذ التحديث.');
        return;
      }
      setApps(Array.isArray(data?.apps) ? data.apps : []);
      onPublicDataChanged();
      notify('ok', msg);
    } catch {
      notify('err', 'تعذر الاتصال بالخادم.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    if (!token) return;
    const target = index + direction;
    if (target < 0 || target >= apps.length) return;
    const next = [...apps];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);

    setBusyId(moved.id);
    try {
      const res = await fetch('/api/admin-apps', {
        method: 'PUT',
        headers: authHeaders(token),
        body: JSON.stringify({
          action: 'reorder',
          orderedIds: next.map((a) => a.id),
        }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        notify('err', data?.error || 'تعذر تحديث الترتيب.');
        return;
      }
      setApps(Array.isArray(data?.apps) ? data.apps : next);
      onPublicDataChanged();
      notify('ok', 'تم تحديث ترتيب التطبيقات.');
    } catch {
      notify('err', 'تعذر الاتصال بالخادم.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!token || !deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      const res = await fetch('/api/admin-apps', {
        method: 'DELETE',
        headers: authHeaders(token),
        body: JSON.stringify({ id: deleteTarget.id }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        notify('err', data?.error || 'تعذر حذف التطبيق.');
        return;
      }
      setApps(Array.isArray(data?.apps) ? data.apps : []);
      setDeleteTarget(null);
      onPublicDataChanged();
      notify('ok', 'تم حذف التطبيق من المخزن المشترك.');
    } catch {
      notify('err', 'تعذر الاتصال بالخادم.');
    } finally {
      setBusyId(null);
    }
  };

  const counts = useMemo(() => {
    const published = apps.filter((a) => a.status !== 'hidden').length;
    const hidden = apps.length - published;
    const featured = apps.filter((a) => Boolean(a.featured)).length;
    return { total: apps.length, published, hidden, featured };
  }, [apps]);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((item) => {
      if (filter === 'published' && item.status === 'hidden') return false;
      if (filter === 'hidden' && item.status !== 'hidden') return false;
      if (filter === 'featured' && !item.featured) return false;
      if (!q) return true;
      return (
        item.name.ar.toLowerCase().includes(q) ||
        item.name.en.toLowerCase().includes(q) ||
        item.description.ar.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q)
      );
    });
  }, [apps, filter, search]);

  const categoryName = (id: string) =>
    CATEGORIES.find((c) => c.id === id)?.shortTitle.ar || id;

  // Loading auth state
  if (authLoading) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#0B1120] text-white flex items-center justify-center p-6"
      >
        <p className="text-sm text-slate-300">جاري التحقق من حالة لوحة الإدارة...</p>
      </div>
    );
  }

  // Unauthenticated: Login / First-run Setup Screen
  if (!token) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-gradient-to-br from-[#090E1A] via-[#131C3A] to-[#26164F] text-white flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md bg-white text-[#0F172A] rounded-2xl border border-slate-200 shadow-2xl p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-3">
              <BrandMark className="w-11 h-11 shrink-0" />
              <div>
                <h1 className="font-display font-bold text-xl leading-tight">
                  لوحة إدارة روابطي
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {requiresSetup ? 'إعداد كلمة المرور لأول مرة' : 'دخول محمي بكلمة مرور'}
                </p>
              </div>
            </div>
            <Lock className="w-5 h-5 text-violet-700 shrink-0" />
          </div>

          {requiresSetup && (
            <div className="mb-5 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-950 leading-relaxed">
              لم يتم تعيين <code dir="ltr" className="font-mono font-semibold">ADMIN_PASSWORD</code> بعد.
              يمكنك إعداد كلمة مرور الإدارة الآن لمرة واحدة، أو ضبطها عبر متغيرات البيئة في Netlify.
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-pw" className="block text-sm font-medium text-slate-700 mb-1.5">
                {requiresSetup ? 'كلمة المرور الجديدة (8 أحرف فأكثر)' : 'كلمة المرور الإدارية'}
              </label>
              <div className="relative">
                <input
                  id="admin-pw"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={requiresSetup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[46px] px-4 pe-11 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute end-2 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {requiresSetup && (
              <div>
                <label htmlFor="admin-pw2" className="block text-sm font-medium text-slate-700 mb-1.5">
                  تأكيد كلمة المرور
                </label>
                <input
                  id="admin-pw2"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[46px] px-4 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
                />
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-800"
              >
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full min-h-[46px] rounded-xl bg-[#0F172A] hover:bg-violet-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              {authSubmitting
                ? 'جاري التحقق...'
                : requiresSetup
                  ? 'حفظ كلمة المرور والدخول'
                  : 'دخول'}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0F172A] cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة إلى موقع روابطي</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated Admin Dashboard
  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#0B1120] text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark className="w-8 h-8 shrink-0" />
            <span className="font-display font-bold text-base sm:text-lg truncate">
              إدارة روابطي
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs sm:text-sm font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <ArrowRight className="w-4 h-4" />
              <span className="hidden sm:inline">عرض الموقع</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-xs sm:text-sm font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل خروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Status Toast */}
        {statusMessage && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm font-medium border flex items-center gap-2 ${
              statusMessage.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {statusMessage.type === 'ok' && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Uninitialized Store Warning */}
        {!initialized && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-950 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>
              المخزن المشترك فارغ حالياً والموقع يعرض محتوى <code dir="ltr" className="font-mono font-semibold">links.js</code>. استورد التطبيقات الحالية أولاً قبل إضافة تطبيق جديد حتى تبقى جميعها ظاهرة للزوار.
            </span>
            <button
              type="button"
              disabled={busyId === 'seed'}
              onClick={handleSeedFromLinks}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" />
              <span>{busyId === 'seed' ? 'جاري الاستيراد...' : 'استيراد الآن'}</span>
            </button>
          </div>
        )}

        {/* Top Summary + Primary Add Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
            <span>
              الكل: <strong className="text-[#0F172A] tabular-nums">{counts.total}</strong>
            </span>
            <span>
              منشور: <strong className="text-emerald-700 tabular-nums">{counts.published}</strong>
            </span>
            <span>
              مخفي: <strong className="text-slate-800 tabular-nums">{counts.hidden}</strong>
            </span>
            <span>
              مميز: <strong className="text-amber-700 tabular-nums">{counts.featured}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة تطبيق جديد</span>
            </button>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'الكل'],
                ['published', 'منشور'],
                ['hidden', 'مخفي'],
                ['featured', 'مميز'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-sm font-medium cursor-pointer whitespace-nowrap ${
                  filter === key
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث في التطبيقات..."
              className="w-full min-h-[42px] ps-9 pe-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-600"
            />
          </div>
        </div>

        {/* Apps List */}
        {loadingApps ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            جاري تحميل التطبيقات...
          </div>
        ) : filteredApps.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
            <h2 className="font-display font-semibold text-lg text-[#0F172A]">
              {apps.length === 0
                ? 'لا توجد تطبيقات محفوظة في المخزن المشترك بعد'
                : 'لا توجد تطبيقات مطابقة للبحث'}
            </h2>
            <p className="text-sm text-slate-600">
              {apps.length === 0
                ? 'اضغط "استيراد الآن" في التنبيه بالأعلى لنقل تطبيقاتك الحالية دفعة واحدة أو أضف تطبيقاً جديداً.'
                : 'جرّب تغيير التصفية أو مسح كلمة البحث.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredApps.map((item) => {
              const globalIndex = apps.findIndex((a) => a.id === item.id);
              const isHidden = item.status === 'hidden';
              const isBusy = busyId === item.id;
              return (
                <article
                  key={item.id}
                  className={`bg-white rounded-2xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                    isHidden ? 'border-slate-200 bg-slate-50/80 opacity-85' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <AdminThumb
                      imageUrl={item.imageUrl}
                      alt={item.name.ar}
                      icon={item.icon}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium">
                        <span className={isHidden ? 'text-slate-500' : 'text-emerald-700'}>
                          {isHidden ? 'مخفي' : 'منشور'}
                        </span>
                        {item.featured && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-amber-700 font-semibold">مميز</span>
                          </>
                        )}
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-violet-700">{categoryName(item.category)}</span>
                      </div>

                      <h3 className="mt-1 font-display font-semibold text-base text-[#0F172A] truncate">
                        {item.name.ar}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 mt-0.5">
                        {item.description.ar}
                      </p>
                      <p dir="ltr" className="text-xs font-mono text-slate-500 truncate mt-1 text-start">
                        {item.url}
                      </p>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy || globalIndex <= 0}
                      onClick={() => handleMove(globalIndex, -1)}
                      aria-label="تحريك للأعلى"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || globalIndex >= apps.length - 1}
                      onClick={() => handleMove(globalIndex, 1)}
                      aria-label="تحريك للأسفل"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handleQuickUpdate(
                          item,
                          { featured: !item.featured },
                          item.featured ? 'تم إلغاء تمييز التطبيق.' : 'تم تحديد التطبيق كمميز.'
                        )
                      }
                      aria-label={item.featured ? 'إلغاء التمييز' : 'تحديد كمميز'}
                      className={`inline-flex items-center justify-center w-10 h-10 rounded-lg border cursor-pointer disabled:opacity-50 ${
                        item.featured
                          ? 'border-amber-300 bg-amber-50 text-amber-600'
                          : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Star className="w-4 h-4" fill={item.featured ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handleQuickUpdate(
                          item,
                          { status: isHidden ? 'published' : 'hidden' },
                          isHidden ? 'تم نشر التطبيق للزوار.' : 'تم إخفاء التطبيق عن الزوار.'
                        )
                      }
                      aria-label={isHidden ? 'إظهار التطبيق' : 'إخفاء التطبيق'}
                      className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer disabled:opacity-50"
                    >
                      {isHidden ? <Eye className="w-4 h-4 text-emerald-700" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-slate-200 bg-white hover:bg-violet-50 hover:border-violet-300 text-sm font-medium text-slate-800 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4 text-violet-700" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`حذف ${item.name.ar}`}
                      className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Add / Edit App Modal */}
      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#090E1A]/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="w-full sm:max-w-xl bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
              <h2 className="font-display font-bold text-lg text-[#0F172A]">
                {form.id ? 'تعديل التطبيق' : 'إضافة تطبيق جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="إغلاق"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    اسم التطبيق *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nameAr}
                    onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                    placeholder="مثال: تحدي جدول الضرب"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    الاسم الإنجليزي (اختياري)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.nameEn}
                    onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                    placeholder="Math Lab"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  وصف التطبيق *
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.descriptionAr}
                  onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })}
                  placeholder="وصف مختصر وواضح لما يقدمه التطبيق..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-600 resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  الوصف الإنجليزي (اختياري)
                </label>
                <textarea
                  rows={2}
                  dir="ltr"
                  value={form.descriptionEn}
                  onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
                  placeholder="Optional English description..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-600 resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  رابط التطبيق (HTTPS فقط) *
                </label>
                <input
                  type="url"
                  dir="ltr"
                  required
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  placeholder="https://my-app.netlify.app"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  رابط صورة التطبيق (اختياري)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://example.com/cover.png"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    القسم
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        category: e.target.value as Exclude<CategoryId, 'social'>,
                      })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-600"
                  >
                    {ADMIN_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-sm font-medium text-slate-700 mb-1">
                    حالة التطبيق
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, status: 'published' })}
                      className={`min-h-[36px] rounded-lg text-sm font-medium cursor-pointer ${
                        form.status === 'published'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      منشور
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, status: 'hidden' })}
                      className={`min-h-[36px] rounded-lg text-sm font-medium cursor-pointer ${
                        form.status === 'hidden'
                          ? 'bg-slate-800 text-white shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      مخفي
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <span className="block text-sm font-medium text-slate-700 mb-2">
                  أيقونة التطبيق
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {ICON_OPTIONS.map((opt) => {
                    const selected = form.icon === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setForm({ ...form, icon: opt.key })}
                        className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-[11px] font-medium cursor-pointer transition-colors ${
                          selected
                            ? 'border-violet-600 bg-violet-50 text-violet-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <AppIcon name={opt.key} className="w-4 h-4" />
                        <span className="truncate max-w-full">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                  className="w-4 h-4 accent-violet-700"
                />
                <span className="text-sm font-medium text-slate-800">
                  إظهار في قسم التطبيقات المميزة
                </span>
              </label>

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-800"
                >
                  {formError}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-600 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {savingForm ? 'جاري الحفظ...' : 'حفظ التطبيق'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#090E1A]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display font-bold text-lg text-[#0F172A]">
              تأكيد حذف التطبيق
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              هل تريد حذف <strong>{deleteTarget.name.ar}</strong> نهائياً من المخزن المشترك؟
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={handleConfirmDelete}
                className="min-h-[42px] px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {busyId === deleteTarget.id ? 'جاري الحذف...' : 'حذف'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
