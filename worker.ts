import {
  handleAdminChangePassword,
  handleAdminLogin,
  handleAdminLogout,
  handleAdminManageLinks,
  handleArticlesSsr,
  handleLegacyApps,
  handlePublicLinks,
  handleRobots,
  handleSitemap,
  jsonResponse,
  StorageBackend,
} from './shared/handlers.ts';

interface KVNamespaceLike {
  get(key: string, type: 'json'): Promise<unknown>;
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

interface AssetsFetcherLike {
  fetch(request: Request | string, init?: RequestInit): Promise<Response>;
}

export interface WorkerEnv {
  DATA?: KVNamespaceLike;
  ASSETS?: AssetsFetcherLike;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  APP_URL?: string;
}

function createKvStore(env: WorkerEnv): StorageBackend {
  return {
    async getJson<T = unknown>(key: string): Promise<T | null> {
      if (!env.DATA) return null;
      try {
        const val = await env.DATA.get(key, 'json');
        return (val as T) ?? null;
      } catch {
        return null;
      }
    },
    async putJson(key: string, value: unknown): Promise<void> {
      if (!env.DATA) {
        throw new Error('KV namespace binding DATA is not configured');
      }
      await env.DATA.put(key, JSON.stringify(value));
    },
    getEnv(name: string): string | null {
      const raw = (env as Record<string, unknown>)[name];
      return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
    },
    isProduction(): boolean {
      return true;
    },
  };
}

function withHeaders(res: Response, extraHeaders: Record<string, string>): Response {
  const headers = new Headers(res.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  for (const [k, v] of Object.entries(extraHeaders)) {
    headers.set(k, v);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

async function fetchAsset(env: WorkerEnv, requestOrUrl: Request | string): Promise<Response> {
  if (!env.ASSETS) {
    return new Response('Static assets binding (ASSETS) is not configured.', { status: 500 });
  }
  return env.ASSETS.fetch(requestOrUrl);
}

async function loadIndexHtml(env: WorkerEnv, origin: string): Promise<string> {
  const indexReq = new Request(`${origin}/index.html`, {
    method: 'GET',
    headers: { Accept: 'text/html' },
  });
  const res = await fetchAsset(env, indexReq);
  if (!res.ok) return '';
  return res.text();
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const store = createKvStore(env);

    // 1) API routes
    if (pathname.startsWith('/api/')) {
      if (!env.DATA && pathname !== '/api/admin-logout') {
        return jsonResponse(
          { error: 'لم يتم ربط مساحة Cloudflare KV باسم DATA في إعدادات الـ Worker بعد.' },
          503
        );
      }

      if (pathname === '/api/public-links') {
        return withHeaders(await handlePublicLinks(request, store), {});
      }
      if (pathname === '/api/apps') {
        return withHeaders(await handleLegacyApps(request, store), {});
      }
      if (pathname === '/api/admin-login') {
        return withHeaders(await handleAdminLogin(request, store), {});
      }
      if (pathname === '/api/admin-change-password') {
        return withHeaders(await handleAdminChangePassword(request, store), {});
      }
      if (pathname === '/api/admin-logout') {
        return withHeaders(await handleAdminLogout(request, store), {});
      }
      if (pathname === '/api/admin-manage-links') {
        return withHeaders(await handleAdminManageLinks(request, store), {});
      }
      return jsonResponse({ error: 'Not found' }, 404);
    }

    // 2) Dynamic sitemap.xml & robots.txt
    if (pathname === '/sitemap.xml') {
      return withHeaders(await handleSitemap(request, store), {});
    }
    if (pathname === '/robots.txt') {
      return withHeaders(handleRobots(request, store), {});
    }

    // 3) Admin panel (/admin and /admin.html) with no-store & noindex headers
    if (pathname === '/admin' || pathname === '/admin/' || pathname === '/admin.html') {
      const adminReq = new Request(`${url.origin}/admin.html`, {
        method: request.method === 'HEAD' ? 'HEAD' : 'GET',
        headers: request.headers,
      });
      const adminRes = await fetchAsset(env, adminReq);
      return withHeaders(adminRes, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Robots-Tag': 'noindex, nofollow',
      });
    }

    if (pathname.startsWith('/admin.') || pathname.startsWith('/admin/')) {
      const res = await fetchAsset(env, request);
      return withHeaders(res, {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Robots-Tag': 'noindex, nofollow',
      });
    }

    // 4) SSR meta tags for /articles and /articles/:id
    if (pathname === '/articles' || pathname === '/articles/' || pathname.startsWith('/articles/')) {
      const htmlTemplate = await loadIndexHtml(env, url.origin);
      if (htmlTemplate) {
        return withHeaders(await handleArticlesSsr(request, store, htmlTemplate), {});
      }
    }

    // 5) Static assets & SPA fallback
    const assetRes = await fetchAsset(env, request);
    if (
      assetRes.status === 404 &&
      (request.method === 'GET' || request.method === 'HEAD') &&
      !pathname.split('/').pop()?.includes('.')
    ) {
      const fallbackReq = new Request(`${url.origin}/index.html`, {
        method: request.method,
        headers: request.headers,
      });
      const fallbackRes = await fetchAsset(env, fallbackReq);
      return withHeaders(fallbackRes, {
        'Cache-Control': 'no-cache, must-revalidate',
      });
    }

    if (pathname === '/service-worker.js') {
      return withHeaders(assetRes, {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      });
    }
    if (
      pathname === '/' ||
      pathname === '/index.html' ||
      pathname === '/links.js' ||
      pathname === '/manifest.json'
    ) {
      return withHeaders(assetRes, {
        'Cache-Control': 'no-cache, must-revalidate',
      });
    }
    if (pathname.startsWith('/assets/')) {
      return withHeaders(assetRes, {
        'Cache-Control': 'public, max-age=604800, stale-while-revalidate=86400',
      });
    }

    return withHeaders(assetRes, {});
  },
};
