import type { ManifestOptions, VitePWAOptions } from 'vite-plugin-pwa';

export const PWA_THEME_COLOR = '#141619';
export const PWA_BACKGROUND_COLOR = '#141619';
export const PWA_ACCENT_COLOR = '#60A5FA';

export const PWA_MANIFEST: Partial<ManifestOptions> = {
  name: 'Bíblia Explicada',
  short_name: 'Bíblia Explicada',
  description:
    'Leitura diária da Bíblia Sagrada em traduções gratuitas (PT, ES, EN) com conforto visual e foco no texto.',
  lang: 'pt-BR',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'portrait',
  theme_color: PWA_THEME_COLOR,
  background_color: PWA_BACKGROUND_COLOR,
  icons: [
    {
      src: '/icons/icon-192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/icons/icon-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/icons/icon-maskable-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
};

export const WORKBOX_RUNTIME_CACHE_RULES = {
  openrouterAndOauthBypass: {
    id: 'openrouter-and-oauth-bypass',
    urlPattern: /(^https:\/\/openrouter\.ai\/.*|[?&]code=)/,
    handler: 'NetworkOnly' as const,
  },
  bibleCatalogs: {
    id: 'bible-catalogs',
    urlPattern:
      /^https:\/\/(bible\.helloao\.org\/api\/available_translations\.json|bible-api\.com\/data)$/,
    handler: 'StaleWhileRevalidate' as const,
    cacheName: 'bible-catalogs-v1',
    maxEntries: 10,
    maxAgeSeconds: 604800,
    statuses: [0, 200],
  },
  helloaoBooks: {
    id: 'helloao-books',
    urlPattern: /^https:\/\/bible\.helloao\.org\/api\/[^/]+\/books\.json$/,
    handler: 'CacheFirst' as const,
    cacheName: 'bible-books-v1',
    maxEntries: 40,
    maxAgeSeconds: 2592000,
    statuses: [0, 200],
  },
  bibleChapters: {
    id: 'bible-chapters',
    urlPattern:
      /^https:\/\/(bible\.helloao\.org\/api\/[^/]+\/[A-Z0-9]{3}\/\d+\.json|bible-api\.com\/data\/[^/]+\/[A-Za-z0-9]{3}\/\d+)$/,
    handler: 'CacheFirst' as const,
    cacheName: 'bible-chapters-v1',
    maxEntries: 150,
    maxAgeSeconds: 2592000,
    statuses: [0, 200],
  },
  pdBiblePt: {
    id: 'pd-bible-pt',
    urlPattern: /^(?:https?:\/\/[^/]+)?\/pd-bible\/pt\/[^?#]*\.json$/,
    handler: 'CacheFirst' as const,
    cacheName: 'pd-bible-pt-v2',
    maxEntries: 20,
    maxAgeSeconds: 2592000,
  },
  apiBibleTranslations: {
    id: 'api-bible-translations',
    urlPattern: /^(?:https?:\/\/[^/]+)?\/api\/bible\/translations(?:\?.*)?$/,
    handler: 'NetworkFirst' as const,
    cacheName: 'api-bible-metadata-v1',
    maxEntries: 20,
    maxAgeSeconds: 86400,
    networkTimeoutSeconds: 3,
    statuses: [200],
  },
  apiBibleBooks: {
    id: 'api-bible-books',
    urlPattern: /^(?:https?:\/\/[^/]+)?\/api\/bible\/books(?:\?.*)?$/,
    handler: 'StaleWhileRevalidate' as const,
    cacheName: 'api-bible-metadata-v1',
    maxEntries: 20,
    maxAgeSeconds: 86400,
    statuses: [200],
  },
  apiBibleChapters: {
    id: 'api-bible-chapters',
    urlPattern: /^(?:https?:\/\/[^/]+)?\/api\/bible\/chapter(?:\?.*)?$/,
    handler: 'NetworkFirst' as const,
    cacheName: 'api-bible-chapters-v1',
    maxEntries: 60,
    maxAgeSeconds: 86400,
    networkTimeoutSeconds: 3,
    statuses: [200],
  },
} as const;

export const WORKBOX_RUNTIME_CACHE_CONFIG: NonNullable<VitePWAOptions['workbox']> = {
  globPatterns: ['**/*.{js,css,html,svg,ico}'],
  cleanupOutdatedCaches: true,
  clientsClaim: true,
  skipWaiting: true,
  navigateFallback: '/index.html',
  navigateFallbackDenylist: [/^\/auth\/callback/, /^\/api\//],
  runtimeCaching: [
    {
      urlPattern: WORKBOX_RUNTIME_CACHE_RULES.openrouterAndOauthBypass.urlPattern,
      handler: WORKBOX_RUNTIME_CACHE_RULES.openrouterAndOauthBypass.handler,
    },
    {
      urlPattern: WORKBOX_RUNTIME_CACHE_RULES.bibleCatalogs.urlPattern,
      handler: WORKBOX_RUNTIME_CACHE_RULES.bibleCatalogs.handler,
      options: {
        cacheName: WORKBOX_RUNTIME_CACHE_RULES.bibleCatalogs.cacheName,
        expiration: {
          maxEntries: WORKBOX_RUNTIME_CACHE_RULES.bibleCatalogs.maxEntries,
          maxAgeSeconds: WORKBOX_RUNTIME_CACHE_RULES.bibleCatalogs.maxAgeSeconds,
        },
        cacheableResponse: {
          statuses: [...WORKBOX_RUNTIME_CACHE_RULES.bibleCatalogs.statuses],
        },
      },
    },
    {
      urlPattern: WORKBOX_RUNTIME_CACHE_RULES.helloaoBooks.urlPattern,
      handler: WORKBOX_RUNTIME_CACHE_RULES.helloaoBooks.handler,
      options: {
        cacheName: WORKBOX_RUNTIME_CACHE_RULES.helloaoBooks.cacheName,
        expiration: {
          maxEntries: WORKBOX_RUNTIME_CACHE_RULES.helloaoBooks.maxEntries,
          maxAgeSeconds: WORKBOX_RUNTIME_CACHE_RULES.helloaoBooks.maxAgeSeconds,
        },
        cacheableResponse: {
          statuses: [...WORKBOX_RUNTIME_CACHE_RULES.helloaoBooks.statuses],
        },
      },
    },
    {
      urlPattern: WORKBOX_RUNTIME_CACHE_RULES.bibleChapters.urlPattern,
      handler: WORKBOX_RUNTIME_CACHE_RULES.bibleChapters.handler,
      options: {
        cacheName: WORKBOX_RUNTIME_CACHE_RULES.bibleChapters.cacheName,
        expiration: {
          maxEntries: WORKBOX_RUNTIME_CACHE_RULES.bibleChapters.maxEntries,
          maxAgeSeconds: WORKBOX_RUNTIME_CACHE_RULES.bibleChapters.maxAgeSeconds,
        },
        cacheableResponse: {
          statuses: [...WORKBOX_RUNTIME_CACHE_RULES.bibleChapters.statuses],
        },
      },
    },
    {
      urlPattern: WORKBOX_RUNTIME_CACHE_RULES.pdBiblePt.urlPattern,
      handler: WORKBOX_RUNTIME_CACHE_RULES.pdBiblePt.handler,
      options: {
        cacheName: WORKBOX_RUNTIME_CACHE_RULES.pdBiblePt.cacheName,
        expiration: {
          maxEntries: WORKBOX_RUNTIME_CACHE_RULES.pdBiblePt.maxEntries,
          maxAgeSeconds: WORKBOX_RUNTIME_CACHE_RULES.pdBiblePt.maxAgeSeconds,
        },
      },
    },
    {
      urlPattern: WORKBOX_RUNTIME_CACHE_RULES.apiBibleTranslations.urlPattern,
      handler: WORKBOX_RUNTIME_CACHE_RULES.apiBibleTranslations.handler,
      options: {
        cacheName: WORKBOX_RUNTIME_CACHE_RULES.apiBibleTranslations.cacheName,
        networkTimeoutSeconds:
          WORKBOX_RUNTIME_CACHE_RULES.apiBibleTranslations.networkTimeoutSeconds,
        expiration: {
          maxEntries: WORKBOX_RUNTIME_CACHE_RULES.apiBibleTranslations.maxEntries,
          maxAgeSeconds: WORKBOX_RUNTIME_CACHE_RULES.apiBibleTranslations.maxAgeSeconds,
        },
        cacheableResponse: {
          statuses: [...WORKBOX_RUNTIME_CACHE_RULES.apiBibleTranslations.statuses],
        },
      },
    },
    {
      urlPattern: WORKBOX_RUNTIME_CACHE_RULES.apiBibleBooks.urlPattern,
      handler: WORKBOX_RUNTIME_CACHE_RULES.apiBibleBooks.handler,
      options: {
        cacheName: WORKBOX_RUNTIME_CACHE_RULES.apiBibleBooks.cacheName,
        expiration: {
          maxEntries: WORKBOX_RUNTIME_CACHE_RULES.apiBibleBooks.maxEntries,
          maxAgeSeconds: WORKBOX_RUNTIME_CACHE_RULES.apiBibleBooks.maxAgeSeconds,
        },
        cacheableResponse: {
          statuses: [...WORKBOX_RUNTIME_CACHE_RULES.apiBibleBooks.statuses],
        },
      },
    },
    {
      urlPattern: WORKBOX_RUNTIME_CACHE_RULES.apiBibleChapters.urlPattern,
      handler: WORKBOX_RUNTIME_CACHE_RULES.apiBibleChapters.handler,
      options: {
        cacheName: WORKBOX_RUNTIME_CACHE_RULES.apiBibleChapters.cacheName,
        networkTimeoutSeconds: WORKBOX_RUNTIME_CACHE_RULES.apiBibleChapters.networkTimeoutSeconds,
        expiration: {
          maxEntries: WORKBOX_RUNTIME_CACHE_RULES.apiBibleChapters.maxEntries,
          maxAgeSeconds: WORKBOX_RUNTIME_CACHE_RULES.apiBibleChapters.maxAgeSeconds,
        },
        cacheableResponse: {
          statuses: [...WORKBOX_RUNTIME_CACHE_RULES.apiBibleChapters.statuses],
        },
      },
    },
  ],
};

export const PWA_PLUGIN_OPTIONS: Partial<VitePWAOptions> = {
  registerType: 'autoUpdate',
  injectRegister: false,
  manifest: PWA_MANIFEST,
  workbox: WORKBOX_RUNTIME_CACHE_CONFIG,
};
