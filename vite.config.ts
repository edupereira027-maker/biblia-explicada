import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { handleApiBibleRequest } from './server/api-bible-proxy';
import { PWA_PLUGIN_OPTIONS } from './src/app/pwa-config';

const packageJson = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf-8'),
) as { version: string };

function parseQuery(searchParams: URLSearchParams): Record<string, string | string[]> {
  const query: Record<string, string | string[]> = {};
  for (const [key, value] of searchParams.entries()) {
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
}

function createApiBibleDevMiddleware(env: Record<string, string>) {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = req.url ?? '';
    if (!rawUrl.startsWith('/api/bible/') && rawUrl !== '/api/bible') {
      next();
      return;
    }

    const parsed = new URL(rawUrl, 'http://localhost');
    const result = await handleApiBibleRequest(
      {
        method: req.method ?? 'GET',
        path: parsed.pathname,
        query: parseQuery(parsed.searchParams),
        headers: req.headers,
      },
      {
        API_BIBLE_KEY: env.API_BIBLE_KEY,
        API_BIBLE_BASE_URL: env.API_BIBLE_BASE_URL,
        VERCEL_URL: env.VERCEL_URL,
        VERCEL_PROJECT_PRODUCTION_URL: env.VERCEL_PROJECT_PRODUCTION_URL,
        ALLOWED_ORIGINS: env.ALLOWED_ORIGINS,
      },
    );

    res.statusCode = result.status;
    for (const [key, value] of Object.entries(result.headers)) {
      res.setHeader(key, value);
    }
    res.end(JSON.stringify(result.body));
  };
}

function apiBibleProxyPlugin(env: Record<string, string>): Plugin {
  const middleware = createApiBibleDevMiddleware(env);
  return {
    name: 'api-bible-proxy-middleware',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    define: {
      __APP_VERSION__: JSON.stringify(packageJson.version),
    },
    plugins: [apiBibleProxyPlugin(env), react(), tailwindcss(), VitePWA(PWA_PLUGIN_OPTIONS)],
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'],
      css: false,
    },
  };
});
