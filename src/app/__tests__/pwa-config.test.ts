import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  PWA_MANIFEST,
  PWA_PLUGIN_OPTIONS,
  WORKBOX_RUNTIME_CACHE_CONFIG,
  WORKBOX_RUNTIME_CACHE_RULES,
} from '../pwa-config';

const ROOT_DIR = process.cwd();

interface VercelConfig {
  rewrites?: Array<{ source: string; destination: string }>;
  headers?: Array<{
    source: string;
    headers: Array<{ key: string; value: string }>;
  }>;
}

describe('PWA manifest configuration', () => {
  it('declares standalone mode and required icons (192, 512, maskable)', () => {
    expect(PWA_PLUGIN_OPTIONS.registerType).toBe('autoUpdate');
    expect(PWA_MANIFEST.display).toBe('standalone');
    expect(PWA_MANIFEST.start_url).toBe('/');
    expect(PWA_MANIFEST.theme_color).toBe('#141619');
    expect(PWA_MANIFEST.background_color).toBe('#141619');

    const icons = PWA_MANIFEST.icons ?? [];
    expect(icons.some((icon) => icon.sizes === '192x192' && icon.type === 'image/png')).toBe(true);
    expect(
      icons.some(
        (icon) => icon.sizes === '512x512' && icon.type === 'image/png' && icon.purpose === 'any',
      ),
    ).toBe(true);
    expect(
      icons.some(
        (icon) =>
          icon.sizes === '512x512' && icon.type === 'image/png' && icon.purpose === 'maskable',
      ),
    ).toBe(true);

    for (const icon of icons) {
      const iconPath = path.join(ROOT_DIR, 'public', icon.src.replace(/^\//, ''));
      expect(fs.existsSync(iconPath), `Missing icon asset: ${iconPath}`).toBe(true);
      expect(fs.statSync(iconPath).size).toBeGreaterThan(0);
    }
  });
});

describe('Workbox runtime cache configuration (AD-5 / AD-10)', () => {
  it('excludes /auth/callback from navigateFallbackDenylist', () => {
    const denylist = WORKBOX_RUNTIME_CACHE_CONFIG.navigateFallbackDenylist ?? [];
    expect(denylist.some((pattern) => pattern.test('/auth/callback'))).toBe(true);
    expect(denylist.some((pattern) => pattern.test('/auth/callback?code=123'))).toBe(true);
    expect(denylist.some((pattern) => pattern.test('/liturgia'))).toBe(false);
  });

  it('places openrouter and OAuth code bypass as first NetworkOnly rule', () => {
    const rules = WORKBOX_RUNTIME_CACHE_CONFIG.runtimeCaching ?? [];
    expect(rules.length).toBeGreaterThanOrEqual(5);

    const firstRule = rules[0];
    expect(firstRule.handler).toBe('NetworkOnly');
    const bypass = firstRule.urlPattern as RegExp;

    expect(bypass.test('https://openrouter.ai/api/v1/chat/completions')).toBe(true);
    expect(bypass.test('https://biblia-explicada.vercel.app/auth/callback?code=abc')).toBe(true);
    expect(bypass.test('https://example.com/callback?foo=1&code=xyz')).toBe(true);
    expect(bypass.test('https://bible-api.com/data/blivre/JHN/1')).toBe(false);
    expect(bypass.test('https://bible.helloao.org/api/por_blj/JHN/1.json')).toBe(false);
  });

  it('configures bible-catalogs, helloao-books, bible-chapters and pd-bible-pt rules', () => {
    const { bibleCatalogs, helloaoBooks, bibleChapters, pdBiblePt } = WORKBOX_RUNTIME_CACHE_RULES;

    expect(bibleCatalogs.handler).toBe('StaleWhileRevalidate');
    expect(bibleCatalogs.cacheName).toBe('bible-catalogs-v1');
    expect(bibleCatalogs.maxEntries).toBe(10);
    expect(bibleCatalogs.maxAgeSeconds).toBe(604800);
    expect(bibleCatalogs.statuses).toEqual([0, 200]);
    expect(
      bibleCatalogs.urlPattern.test('https://bible.helloao.org/api/available_translations.json'),
    ).toBe(true);
    expect(bibleCatalogs.urlPattern.test('https://bible-api.com/data')).toBe(true);

    expect(helloaoBooks.handler).toBe('CacheFirst');
    expect(helloaoBooks.cacheName).toBe('bible-books-v1');
    expect(helloaoBooks.maxEntries).toBe(40);
    expect(helloaoBooks.maxAgeSeconds).toBe(2592000);
    expect(helloaoBooks.statuses).toEqual([0, 200]);
    expect(helloaoBooks.urlPattern.test('https://bible.helloao.org/api/por_blj/books.json')).toBe(
      true,
    );

    expect(bibleChapters.handler).toBe('CacheFirst');
    expect(bibleChapters.cacheName).toBe('bible-chapters-v1');
    expect(bibleChapters.maxEntries).toBe(150);
    expect(bibleChapters.maxAgeSeconds).toBe(2592000);
    expect(bibleChapters.statuses).toEqual([0, 200]);
    expect(
      bibleChapters.urlPattern.test('https://bible.helloao.org/api/por_blj/JHN/15.json'),
    ).toBe(true);
    expect(bibleChapters.urlPattern.test('https://bible-api.com/data/blivre/JHN/1')).toBe(true);

    expect(pdBiblePt.handler).toBe('CacheFirst');
    expect(pdBiblePt.cacheName).toBe('pd-bible-pt-v2');
    expect(pdBiblePt.maxEntries).toBe(20);
    expect(pdBiblePt.maxAgeSeconds).toBe(2592000);
    expect(pdBiblePt.urlPattern.test('/pd-bible/pt/tob.json')).toBe(true);
    expect(pdBiblePt.urlPattern.test('https://biblia-explicada.vercel.app/pd-bible/pt/tob.json')).toBe(
      true,
    );
    expect(pdBiblePt.urlPattern.test('/other/pd-bible/pt/tob.json')).toBe(false);
    expect(pdBiblePt.urlPattern.test('/foo?next=/pd-bible/pt/tob.json')).toBe(false);
    expect(pdBiblePt.urlPattern.test('/pd-bible/pt/tob.json?foo=bar')).toBe(false);
  });
});

describe('vercel.json static deploy configuration (AD-7 / AD-10)', () => {
  it('rewrites /liturgia and /auth/callback to /index.html and disables immutable caching for SW and manifest', () => {
    const raw = fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf-8');
    const config = JSON.parse(raw) as VercelConfig;

    const rewrites = config.rewrites ?? [];
    expect(
      rewrites.some((rule) => rule.source === '/liturgia' && rule.destination === '/index.html'),
    ).toBe(true);
    expect(
      rewrites.some(
        (rule) => rule.source === '/auth/callback' && rule.destination === '/index.html',
      ),
    ).toBe(true);

    const headers = config.headers ?? [];
    for (const assetPath of ['/sw.js', '/manifest.webmanifest']) {
      const entry = headers.find((item) => item.source === assetPath);
      expect(entry, `Missing header rule for ${assetPath}`).toBeDefined();
      const cacheControl = entry?.headers.find(
        (header) => header.key.toLowerCase() === 'cache-control',
      );
      expect(cacheControl, `Missing Cache-Control header for ${assetPath}`).toBeDefined();
      expect(cacheControl?.value).toMatch(/(no-cache|max-age=0)/i);
      expect(cacheControl?.value).not.toMatch(/immutable/i);
    }
  });
});

describe('built PWA artifacts (when dist/ exists)', () => {
  const distDir = path.join(ROOT_DIR, 'dist');
  const manifestPath = path.join(distDir, 'manifest.webmanifest');
  const swPath = path.join(distDir, 'sw.js');

  it.skipIf(!fs.existsSync(manifestPath) || !fs.existsSync(swPath))(
    'emits valid manifest.webmanifest and Workbox sw.js',
    () => {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as {
        display?: string;
        icons?: Array<{ sizes?: string; purpose?: string }>;
      };
      expect(manifest.display).toBe('standalone');
      expect(manifest.icons?.some((icon) => icon.sizes === '192x192')).toBe(true);
      expect(
        manifest.icons?.some((icon) => icon.sizes === '512x512' && icon.purpose === 'any'),
      ).toBe(true);
      expect(
        manifest.icons?.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable'),
      ).toBe(true);

      const swSource = fs.readFileSync(swPath, 'utf-8');
      expect(swSource).toMatch(/auth\\\/callback/);
      expect(swSource).toContain('NetworkOnly');
      expect(swSource).toContain('openrouter');
      expect(swSource).toContain('bible-catalogs-v1');
      expect(swSource).toContain('bible-books-v1');
      expect(swSource).toContain('bible-chapters-v1');
      expect(swSource).toContain('pd-bible-pt-v2');
      expect(swSource).not.toContain('pd-bible-pt-v1');
    },
  );
});
