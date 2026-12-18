import { useEffect, useState } from 'react';
import { Download, RefreshCw, WifiOff, X } from 'lucide-react';
import { Lang } from '../types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(ua) && !/crios|fxios/.test(ua);
    setIsIOS(isIOSDevice);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

interface PWAInstallButtonProps {
  lang: Lang;
  onInstalled?: () => void;
}

export function PWAInstallButton({ lang, onInstalled }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={async () => {
          const accepted = await install();
          if (accepted && onInstalled) onInstalled();
        }}
        className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl bg-violet-600/90 hover:bg-violet-500 border border-violet-400/40 text-white font-medium text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        <Download className="w-4 h-4" strokeWidth={2.2} />
        <span>{lang === 'ar' ? 'تثبيت التطبيق' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl bg-violet-600/90 hover:bg-violet-500 border border-violet-400/40 text-white font-medium text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <Download className="w-4 h-4" strokeWidth={2.2} />
          <span>{lang === 'ar' ? 'تثبيت على iPhone' : 'Install on iOS'}</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#090E1A]/70 backdrop-blur-xs"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm bg-white text-[#0F172A] rounded-2xl border border-slate-200 p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display font-bold text-lg">
                  {lang === 'ar' ? 'تثبيت روابطي على جهازك' : 'Install on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm text-slate-700 leading-relaxed list-decimal list-inside">
                {lang === 'ar' ? (
                  <>
                    <li>اضغط على زر <strong>المشاركة (Share)</strong> في شريط Safari.</li>
                    <li>مرر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية</strong>.</li>
                    <li>اضغط <strong>إضافة</strong> ليظهر تطبيق روابطي مع تطبيقاتك.</li>
                  </>
                ) : (
                  <>
                    <li>Tap the <strong>Share</strong> button in Safari.</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                    <li>Tap <strong>Add</strong> to launch Rawabeti like a native app.</li>
                  </>
                )}
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#0F172A] hover:bg-violet-700 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {lang === 'ar' ? 'حسناً' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineBanner({ lang }: { lang: Lang }) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="bg-amber-600 text-white text-xs sm:text-sm py-2 px-4 text-center flex items-center justify-center gap-2"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>
        {lang === 'ar'
          ? 'أنت غير متصل بالإنترنت — يتم عرض النسخة المحفوظة مؤقتاً.'
          : 'You are offline — showing the cached version.'}
      </span>
    </div>
  );
}

interface UpdateBannerProps {
  lang: Lang;
  onUpdate: () => void;
  onDismiss: () => void;
}

export function ServiceWorkerUpdateBanner({
  lang,
  onUpdate,
  onDismiss,
}: UpdateBannerProps) {
  return (
    <div
      role="status"
      className="fixed top-20 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-50 max-w-[92vw] bg-[#0F172A] text-white border border-emerald-400/40 rounded-xl shadow-2xl px-4 py-3 flex flex-wrap items-center gap-3 text-sm"
    >
      <RefreshCw className="w-4 h-4 text-emerald-400 shrink-0" />
      <span>
        {lang === 'ar'
          ? 'يتوفر إصدار جديد من روابطي.'
          : 'A new version of Rawabeti is available.'}
      </span>
      <button
        type="button"
        onClick={onUpdate}
        className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#090E1A] text-xs font-semibold cursor-pointer whitespace-nowrap"
      >
        {lang === 'ar' ? 'تحديث الآن' : 'Refresh'}
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={lang === 'ar' ? 'إغلاق التنبيه' : 'Dismiss'}
        className="text-slate-400 hover:text-white cursor-pointer p-1"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
