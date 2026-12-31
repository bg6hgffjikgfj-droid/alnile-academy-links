import { getStore } from '@netlify/blobs';
import {
  handleAdminChangePassword,
  handleAdminLogin,
  handleAdminLogout,
  handleAdminManageLinks,
  handleArticlesApi,
  handleLegacyApps,
  handlePublicLinks,
  jsonResponse,
  StorageBackend,
} from '../../shared/handlers.ts';

const BLOB_STORE_NAME = 'rawabeti-data';

function getEnvValue(name: string): string | null {
  const netlifyEnv = (globalThis as { Netlify?: { env?: { get?: (key: string) => string | undefined } } })
    .Netlify?.env;
  const fromNetlify = typeof netlifyEnv?.get === 'function' ? netlifyEnv.get(name) : undefined;
  const fromProcess = typeof process !== 'undefined' ? process.env?.[name] : undefined;
  const val = fromNetlify ?? fromProcess;
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
}

function createBlobsStore(): StorageBackend {
  const store = getStore({ name: BLOB_STORE_NAME, consistency: 'strong' });

  return {
    async getJson<T = unknown>(key: string): Promise<T | null> {
      try {
        const value = await store.get(key, { type: 'json' });
        return (value as T) ?? null;
      } catch {
        return null;
      }
    },
    async putJson(key: string, value: unknown): Promise<void> {
      await store.setJSON(key, value);
    },
    getEnv(name: string): string | null {
      return getEnvValue(name);
    },
    isProduction(): boolean {
      const nodeEnv = getEnvValue('NODE_ENV');
      const netlifyContext = getEnvValue('CONTEXT');
      return nodeEnv === 'production' || Boolean(netlifyContext);
    },
  };
}

function withSecurityHeaders(res: Response): Response {
  const headers = new Headers(res.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

function normalizeApiPath(rawUrl: string): string {
  const parsed = new URL(rawUrl, 'https://localhost');
  const trimmed = parsed.pathname.replace(/\/+$/, '') || '/';
  return trimmed.replace(/^\/\.netlify\/functions\/api(?=\/|$)/, '/api');
}

export default async function handler(req: Request): Promise<Response> {
  const pathname = normalizeApiPath(req.url);

  let store: StorageBackend;
  try {
    store = createBlobsStore();
  } catch (err) {
    console.error('Netlify Blobs initialization error:', err);
    return jsonResponse(
      { error: 'تعذر الاتصال بمخزن Netlify Blobs حالياً.' },
      503
    );
  }

  if (pathname === '/api/public-links') {
    return withSecurityHeaders(await handlePublicLinks(req, store));
  }
  if (pathname === '/api/apps') {
    return withSecurityHeaders(await handleLegacyApps(req, store));
  }
  if (pathname === '/api/admin-login') {
    return withSecurityHeaders(await handleAdminLogin(req, store));
  }
  if (pathname === '/api/admin-change-password') {
    return withSecurityHeaders(await handleAdminChangePassword(req, store));
  }
  if (pathname === '/api/admin-logout') {
    return withSecurityHeaders(await handleAdminLogout(req, store));
  }
  if (pathname === '/api/admin-manage-links') {
    return withSecurityHeaders(await handleAdminManageLinks(req, store));
  }
  if (pathname === '/api/articles') {
    return withSecurityHeaders(await handleArticlesApi(req, store));
  }
  if (pathname.startsWith('/api/articles/')) {
    const rawId = pathname.slice('/api/articles/'.length);
    let decodedId = rawId;
    try {
      decodedId = decodeURIComponent(rawId);
    } catch {
      decodedId = rawId;
    }
    return withSecurityHeaders(await handleArticlesApi(req, store, decodedId));
  }

  return jsonResponse({ error: 'Not found' }, 404);
}

export const config = {
  path: '/api/*',
};
