import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleApiBibleRequest } from '../../server/api-bible-proxy.js';

interface VercelLikeRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
}

function parseQueryFromUrl(
  rawUrl: string | undefined,
  fallbackQuery?: Record<string, string | string[] | undefined>,
): Record<string, string | string[] | undefined> {
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl, 'http://localhost');
      const query: Record<string, string | string[]> = {};
      for (const [key, value] of parsed.searchParams.entries()) {
        if (key === 'route') {
          continue;
        }
        const existing = query[key];
        if (existing === undefined) {
          query[key] = value;
        } else if (Array.isArray(existing)) {
          existing.push(value);
        } else {
          query[key] = [existing, value];
        }
      }
      return query;
    } catch {
      // Fallback below.
    }
  }

  const query: Record<string, string | string[] | undefined> = {};
  if (fallbackQuery) {
    for (const [key, value] of Object.entries(fallbackQuery)) {
      if (key === 'route') {
        continue;
      }
      query[key] = value;
    }
  }
  return query;
}

function resolveRoutePath(req: VercelLikeRequest): string {
  const routeParam = req.query?.route;
  if (typeof routeParam === 'string' && routeParam.trim()) {
    return `/api/bible/${routeParam.trim()}`;
  }
  if (Array.isArray(routeParam)) {
    return '';
  }

  if (req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      const routeFromQuery = parsed.searchParams.get('route');
      if (routeFromQuery && routeFromQuery.trim()) {
        return `/api/bible/${routeFromQuery.trim()}`;
      }
      if (parsed.pathname && parsed.pathname !== '/' && !parsed.pathname.includes('[route]')) {
        return parsed.pathname;
      }
    } catch {
      // Ignore malformed URL and fall back to empty path (400).
    }
  }

  return '';
}

export default async function handler(
  req: VercelLikeRequest,
  res: ServerResponse,
): Promise<void> {
  const path = resolveRoutePath(req);

  const result = await handleApiBibleRequest(
    {
      method: req.method ?? 'GET',
      path,
      query: parseQueryFromUrl(req.url, req.query),
      headers: req.headers,
    },
    {
      API_BIBLE_KEY: process.env.API_BIBLE_KEY,
      API_BIBLE_BASE_URL: process.env.API_BIBLE_BASE_URL,
      VERCEL_URL: process.env.VERCEL_URL,
      VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
      ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
    },
  );

  res.statusCode = result.status;
  for (const [key, value] of Object.entries(result.headers)) {
    res.setHeader(key, value);
  }
  res.end(JSON.stringify(result.body));
}
