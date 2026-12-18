/**
 * Security & safe storage helpers for Rawabeti | My Links.
 * - Allows strictly HTTPS URLs for external apps/links.
 * - Allows strictly valid mailto: URLs for email links.
 * - Allows strictly HTTPS URLs or safe local paths (/assets/..., /src/assets/...) for images.
 * - Zero personal data tracking, zero cookies, zero external analytics.
 */

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Validates that an external link uses the HTTPS protocol exclusively.
 * Rejects javascript:, data:, vbscript:, http:, or malformed strings.
 */
export function isSafeHttpsUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Validates an optional image URL (allows https:// or safe local root-relative path).
 */
export function isSafeImageUrl(rawUrl: string | undefined): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
    return trimmed;
  }
  return isSafeHttpsUrl(trimmed) ? trimmed : '';
}

/**
 * Validates a mailto: URL containing a well-formed email address.
 */
export function isSafeMailtoUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed.toLowerCase().startsWith('mailto:')) return false;
  const addressPart = trimmed.slice(7).split('?')[0].trim();
  return SIMPLE_EMAIL_RE.test(addressPart);
}

/**
 * Returns a validated safe href for opening, or null if invalid/unsafe.
 */
export function getSafeLinkHref(rawUrl: string, isEmail = false): string | null {
  if (isEmail) {
    return isSafeMailtoUrl(rawUrl) ? rawUrl.trim() : null;
  }
  return isSafeHttpsUrl(rawUrl) ? rawUrl.trim() : null;
}

/**
 * Strips control characters from user-editable text strings before display.
 * (React JSX also escapes HTML automatically — never use dangerouslySetInnerHTML.)
 */
export function sanitizePlainText(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

export function loadStringArray(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is string => typeof item === 'string' && item.length > 0 && item.length < 120
    );
  } catch {
    return [];
  }
}

export function saveStringArray(key: string, values: string[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(values));
  } catch {
    // Storage may be disabled in private browsing; fail silently
  }
}

export function loadClickCounts(key: string): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const safeMap: Record<string, number> = {};
    for (const [id, count] of Object.entries(parsed)) {
      if (typeof count === 'number' && Number.isFinite(count) && count >= 0 && count < 1000000) {
        safeMap[id] = Math.floor(count);
      }
    }
    return safeMap;
  } catch {
    return {};
  }
}

export function saveClickCounts(key: string, counts: Record<string, number>): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(counts));
  } catch {
    // Fail silently if storage quota or privacy settings block writes
  }
}
