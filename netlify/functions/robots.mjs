import { generateRobotsTxt, resolveBaseUrl } from '../lib/seo.mjs';

export default async function handler(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405 });
  }
  const baseUrl = resolveBaseUrl(req);
  const body = generateRobotsTxt(baseUrl);

  return new Response(req.method === 'HEAD' ? null : body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export const config = {
  path: '/robots.txt',
};
