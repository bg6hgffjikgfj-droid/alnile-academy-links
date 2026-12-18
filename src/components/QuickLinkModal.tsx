import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Trash2, X } from 'lucide-react';
import { AppLinkItem, Lang } from '../types';
import { isSafeHttpsUrl } from '../utils/security';

export type QuickLinkModalMode = 'closed' | 'auth' | 'form' | 'delete';
export type LinkTypeChoice = 'apps' | 'ads';

export interface QuickLinkDraft {
  id?: string;
  name: string;
  url: string;
  category: LinkTypeChoice;
  description: string;
}

interface QuickLinkModalProps {
  mode: QuickLinkModalMode;
  lang: Lang;
  requiresSetup: boolean;
  editingItem: AppLinkItem | null;
  deletingItem: AppLinkItem | null;
  submitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onAuthSubmit: (password: string, action: 'login' | 'setup') => Promise<boolean>;
  onSaveLink: (draft: QuickLinkDraft) => Promise<boolean>;
  onConfirmDelete: (id: string) => Promise<boolean>;
}

export function QuickLinkModal({
  mode,
  lang,
  requiresSetup,
  editingItem,
  deletingItem,
  submitting,
  serverError,
  onClose,
  onAuthSubmit,
  onSaveLink,
  onConfirmDelete,
}: QuickLinkModalProps) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState<LinkTypeChoice>('apps');
  const [description, setDescription] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setLocalError(null);
    if (mode === 'form') {
      if (editingItem) {
        setName(editingItem.name[lang] || editingItem.name.ar || '');
        setUrl(editingItem.url || '');
        setCategory(editingItem.category === 'ads' ? 'ads' : 'apps');
        setDescription(editingItem.description[lang] || editingItem.description.ar || '');
      } else {
        setName('');
        setUrl('');
        setCategory('apps');
        setDescription('');
      }
    }
    if (mode === 'auth') {
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
    }
  }, [mode, editingItem, lang]);

  useEffect(() => {
    if (mode === 'closed') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [mode, submitting, onClose]);

  if (mode === 'closed') return null;

  const errorText = localError || serverError;

  const handleAuthForm = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const trimmed = password.trim();
    if (!trimmed) {
      setLocalError(lang === 'ar' ? 'يرجى إدخال كلمة المرور.' : 'Please enter the password.');
      return;
    }
    if (requiresSetup) {
      if (trimmed.length < 8) {
        setLocalError(
          lang === 'ar'
            ? 'يجب أن لا تقل كلمة المرور عن 8 أحرف.'
            : 'Password must be at least 8 characters.'
        );
        return;
      }
      if (trimmed !== confirmPassword.trim()) {
        setLocalError(
          lang === 'ar' ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.'
        );
        return;
      }
    }
    await onAuthSubmit(trimmed, requiresSetup ? 'setup' : 'login');
  };

  const handleLinkForm = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const cleanName = name.trim();
    const cleanUrl = url.trim();
    const cleanDescription = description.trim();

    if (!cleanName) {
      setLocalError(lang === 'ar' ? 'يرجى إدخال اسم الرابط.' : 'Please enter a link name.');
      return;
    }
    if (!isSafeHttpsUrl(cleanUrl)) {
      setLocalError(
        lang === 'ar'
          ? 'يرجى إدخال رابط صحيح يبدأ بـ https://'
          : 'Please enter a valid URL starting with https://'
      );
      return;
    }

    await onSaveLink({
      id: editingItem?.id,
      name: cleanName,
      url: cleanUrl,
      category,
      description: cleanDescription,
    });
  };

  const handleDeleteClick = async () => {
    if (!deletingItem) return;
    setLocalError(null);
    await onConfirmDelete(deletingItem.id);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-link-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#090E1A]/65 backdrop-blur-xs"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            {mode === 'auth' && <Lock className="w-5 h-5 text-violet-700 shrink-0" />}
            {mode === 'delete' && <Trash2 className="w-5 h-5 text-rose-600 shrink-0" />}
            <h2
              id="quick-link-modal-title"
              className="font-display font-bold text-lg text-[#0F172A] truncate"
            >
              {mode === 'auth'
                ? requiresSetup
                  ? lang === 'ar'
                    ? 'تعيين كلمة مرور الإدارة'
                    : 'Set Admin Password'
                  : lang === 'ar'
                    ? 'تأكيد هوية صاحب الموقع'
                    : 'Owner Sign In'
                : mode === 'delete'
                  ? lang === 'ar'
                    ? 'تأكيد حذف الرابط'
                    : 'Confirm Delete'
                  : editingItem
                    ? lang === 'ar'
                      ? 'تعديل الرابط'
                      : 'Edit Link'
                    : lang === 'ar'
                      ? 'إضافة رابط جديد'
                      : 'Add New Link'}
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Auth Form */}
        {mode === 'auth' && (
          <form onSubmit={handleAuthForm} className="p-6 space-y-4 overflow-y-auto" noValidate>
            <p className="text-sm text-slate-600 leading-relaxed">
              {requiresSetup
                ? lang === 'ar'
                  ? 'لم يتم تعيين كلمة مرور للإدارة بعد. اختر كلمة مرور لحماية إضافة وتعديل وحذف روابطك.'
                  : 'No admin password is set yet. Choose one to protect adding, editing, and deleting links.'
                : lang === 'ar'
                  ? 'أدخل كلمة المرور الإدارية لحفظ روابطك أو تعديلها أو حذفها بأمان.'
                  : 'Enter your admin password to safely add, edit, or delete links.'}
            </p>

            <div>
              <label
                htmlFor="quick-auth-password"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                {requiresSetup
                  ? lang === 'ar'
                    ? 'كلمة المرور الجديدة (8 أحرف فأكثر)'
                    : 'New password (8+ characters)'
                  : lang === 'ar'
                    ? 'كلمة المرور'
                    : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="quick-auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={requiresSetup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] px-3.5 pe-11 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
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
                <label
                  htmlFor="quick-auth-confirm"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  {lang === 'ar' ? 'تأكيد كلمة المرور' : 'Confirm password'}
                </label>
                <input
                  id="quick-auth-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
                />
              </div>
            )}

            {errorText && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-800"
              >
                {errorText}
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0F172A] hover:bg-violet-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? lang === 'ar'
                    ? 'جاري التحقق...'
                    : 'Checking...'
                  : requiresSetup
                    ? lang === 'ar'
                      ? 'حفظ والدخول'
                      : 'Save & Continue'
                    : lang === 'ar'
                      ? 'دخول ومتابعة'
                      : 'Sign In & Continue'}
              </button>
            </div>
          </form>
        )}

        {/* Add / Edit Link Form */}
        {mode === 'form' && (
          <form onSubmit={handleLinkForm} className="p-6 space-y-4 overflow-y-auto" noValidate>
            <div>
              <label
                htmlFor="quick-link-name"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                {lang === 'ar' ? 'اسم الرابط *' : 'Link Name *'}
              </label>
              <input
                id="quick-link-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: تطبيقي أو اسم الإعلان' : 'e.g. My App or Ad Title'}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
              />
            </div>

            <div>
              <label
                htmlFor="quick-link-url"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                {lang === 'ar' ? 'الرابط *' : 'Link URL *'}
              </label>
              <input
                id="quick-link-url"
                type="url"
                dir="ltr"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://your-site.netlify.app"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm font-mono text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
              />
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-700 mb-1.5">
                {lang === 'ar' ? 'النوع *' : 'Section *'}
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  aria-pressed={category === 'apps'}
                  onClick={() => setCategory('apps')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                    category === 'apps'
                      ? 'border-violet-700 bg-violet-700 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {lang === 'ar' ? 'تطبيقاتي' : 'My Apps'}
                </button>
                <button
                  type="button"
                  aria-pressed={category === 'ads'}
                  onClick={() => setCategory('ads')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                    category === 'ads'
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {lang === 'ar' ? 'إعلاناتي' : 'My Ads'}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="quick-link-desc"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                {lang === 'ar' ? 'وصف الرابط (اختياري)' : 'Link Description (optional)'}
              </label>
              <textarea
                id="quick-link-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  lang === 'ar' ? 'اكتب نبذة مختصرة إن رغبت...' : 'Write a brief note if you like...'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600 resize-none"
              />
            </div>

            {errorText && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-800"
              >
                {errorText}
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? lang === 'ar'
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : lang === 'ar'
                    ? 'حفظ'
                    : 'Save'}
              </button>
            </div>
          </form>
        )}

        {/* Confirm Delete View */}
        {mode === 'delete' && deletingItem && (
          <div className="p-6 space-y-4">
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
              {lang === 'ar'
                ? `هل تريد حذف "${deletingItem.name.ar}" نهائياً من الموقع؟`
                : `Do you want to permanently delete "${deletingItem.name.en}"?`}
            </p>

            {errorText && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-800"
              >
                {errorText}
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleDeleteClick}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? lang === 'ar'
                    ? 'جاري الحذف...'
                    : 'Deleting...'
                  : lang === 'ar'
                    ? 'تأكيد الحذف'
                    : 'Delete'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
