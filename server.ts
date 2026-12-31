import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  handleAdminChangePassword,
  handleAdminLogin,
  handleAdminLogout,
  handleAdminManageLinks,
  handleArticlesApi,
  handleArticlesSsr,
  handleLegacyApps,
  handlePublicLinks,
  handleRobots,
  handleSitemap,
  StorageBackend,
} from './shared/handlers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// In-memory preview store mirroring Netlify Blobs (store: rawabeti-data).
// On Netlify production, netlify/functions/api.mts persists permanently via @netlify/blobs.
const memoryStoreMap = new Map<string, unknown>();

const previewStore: StorageBackend = {
  async getJson<T = unknown>(key: string): Promise<T | null> {
    if (!memoryStoreMap.has(key)) return null;
    return (memoryStoreMap.get(key) as T) ?? null;
  },
  async putJson(key: string, value: unknown): Promise<void> {
    memoryStoreMap.set(key, value);
  },
  getEnv(name: string): string | null {
    const raw = process.env[name];
    return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : null;
  },
  isProduction(): boolean {
    return isProd;
  },
};

function toWebRequest(req: express.Request): Request {
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto =
    (Array.isArray(protoHeader) ? protoHeader[0] : protoHeader)?.split(',')[0].trim() ||
    req.protocol ||
    'http';
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
  const host =
    (Array.isArray(hostHeader) ? hostHeader[0] : hostHeader)?.split(',')[0].trim() ||
    `localhost:${PORT}`;
  const fullUrl = `${proto}://${host}${req.originalUrl || req.url}`;

  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (Array.isArray(v)) {
      for (const item of v) headers.append(k, item);
    } else if (typeof v === 'string') {
      headers.set(k, v);
    }
  }

  const init: RequestInit = {
    method: req.method,
    headers,
  };

  if (req.method !== 'GET' && req.method !== 'HEAD' && req.body !== undefined) {
    init.body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
  }

  return new Request(fullUrl, init);
}

async function sendWebResponse(res: express.Response, webRes: Response): Promise<void> {
  res.status(webRes.status);
  const setCookies =
    typeof (webRes.headers as any).getSetCookie === 'function'
      ? ((webRes.headers as any).getSetCookie() as string[])
      : [];

  webRes.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') return;
    res.setHeader(key, value);
  });
  if (setCookies.length > 0) {
    res.setHeader('Set-Cookie', setCookies);
  }

  const body = await webRes.text();
  res.send(body);
}

function setNoCache(res: express.Response) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(express.json({ limit: '512kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Standalone Arabic RTL admin panel on /admin and /admin/
  app.get(['/admin', '/admin/', '/admin.html'], (_req, res) => {
    setNoCache(res);
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    const filePath = isProd
      ? path.resolve(__dirname, 'dist', 'admin.html')
      : path.resolve(__dirname, 'public', 'admin.html');
    if (fs.existsSync(filePath)) {
      return res.sendFile(filePath);
    }
    return res.status(404).send('admin.html not found');
  });

  // Dynamic /sitemap.xml & /robots.txt
  app.get('/sitemap.xml', async (req, res) => {
    await sendWebResponse(res, await handleSitemap(toWebRequest(req), previewStore));
  });

  app.get('/robots.txt', (req, res) => {
    sendWebResponse(res, handleRobots(toWebRequest(req), previewStore)).catch(() =>
      res.status(500).end()
    );
  });

  // API routes matching netlify/functions/api.mts
  app.get('/api/public-links', async (req, res) => {
    await sendWebResponse(res, await handlePublicLinks(toWebRequest(req), previewStore));
  });

  app.get('/api/apps', async (req, res) => {
    await sendWebResponse(res, await handleLegacyApps(toWebRequest(req), previewStore));
  });

  app.all('/api/admin-login', async (req, res) => {
    await sendWebResponse(res, await handleAdminLogin(toWebRequest(req), previewStore));
  });

  app.all('/api/admin-change-password', async (req, res) => {
    await sendWebResponse(res, await handleAdminChangePassword(toWebRequest(req), previewStore));
  });

  app.post('/api/admin-logout', async (req, res) => {
    await sendWebResponse(res, await handleAdminLogout(toWebRequest(req), previewStore));
  });

  app.all('/api/admin-manage-links', async (req, res) => {
    await sendWebResponse(res, await handleAdminManageLinks(toWebRequest(req), previewStore));
  });

  app.all('/api/articles', async (req, res) => {
    await sendWebResponse(res, await handleArticlesApi(toWebRequest(req), previewStore));
  });

  app.all('/api/articles/:id', async (req, res) => {
    await sendWebResponse(
      res,
      await handleArticlesApi(toWebRequest(req), previewStore, req.params.id || '')
    );
  });

  async function loadBaseHtml(
    reqUrl: string,
    viteInstance: Awaited<ReturnType<typeof createViteServer>> | null
  ): Promise<string> {
    if (!isProd && viteInstance) {
      const raw = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
      return viteInstance.transformIndexHtml(reqUrl, raw);
    }
    const distIndex = path.resolve(__dirname, 'dist', 'index.html');
    return fs.existsSync(distIndex) ? fs.readFileSync(distIndex, 'utf-8') : '';
  }

  let vite: Awaited<ReturnType<typeof createViteServer>> | null = null;
  if (!isProd) {
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
  }

  app.get(['/articles', '/articles/', '/articles/:id'], async (req, res, next) => {
    try {
      const template = await loadBaseHtml(req.originalUrl, vite);
      if (!template) return next();
      const webRes = await handleArticlesSsr(toWebRequest(req), previewStore, template);
      await sendWebResponse(res, webRes);
    } catch (err) {
      return next(err);
    }
  });

  if (!isProd && vite) {
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rawabeti server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
