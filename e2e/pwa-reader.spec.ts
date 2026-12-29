import { expect, test } from '@playwright/test';

const MOCK_CATALOG_BIBLE_API = {
  translations: [
    {
      identifier: 'blivre',
      name: 'Bíblia Livre',
      language: 'Portuguese',
      language_code: 'por',
      license: 'CC BY 4.0',
    },
    {
      identifier: 'rv1909',
      name: 'Reina Valera 1909',
      language: 'Spanish',
      language_code: 'spa',
      license: 'Public Domain',
    },
    {
      identifier: 'web',
      name: 'World English Bible',
      language: 'English',
      language_code: 'eng',
      license: 'Public Domain',
    },
  ],
};

const MOCK_CHAPTERS: Record<string, { translation: { identifier: string; name: string; language_code: string }; verses: Array<{ verse: number; text: string }> }> = {
  blivre: {
    translation: { identifier: 'blivre', name: 'Bíblia Livre', language_code: 'por' },
    verses: [
      { verse: 1, text: 'No princípio era o Verbo, e o Verbo estava com Deus, e o Verbo era Deus.' },
      { verse: 2, text: 'Ele estava no princípio com Deus.' },
      { verse: 3, text: 'Todas as coisas foram feitas por ele, e sem ele nada do que foi feito se fez.' },
      { verse: 4, text: 'Nele estava a vida, e a vida era a luz dos homens.' },
    ],
  },
  rv1909: {
    translation: { identifier: 'rv1909', name: 'Reina Valera 1909', language_code: 'spa' },
    verses: [
      { verse: 1, text: 'En el principio era el Verbo, y el Verbo era con Dios, y el Verbo era Dios.' },
      { verse: 2, text: 'Este era en el principio con Dios.' },
      { verse: 3, text: 'Todas las cosas por él fueron hechas; y sin él nada de lo que es hecho, fue hecho.' },
      { verse: 4, text: 'En él estaba la vida, y la vida era la luz de los hombres.' },
    ],
  },
  web: {
    translation: { identifier: 'web', name: 'World English Bible', language_code: 'eng' },
    verses: [
      { verse: 1, text: 'In the beginning was the Word, and the Word was with God, and the Word was God.' },
      { verse: 2, text: 'The same was in the beginning with God.' },
      { verse: 3, text: 'All things were made through him. Without him, nothing was made that has been made.' },
      { verse: 4, text: 'In him was life, and the life was the light of men.' },
    ],
  },
};

test('PWA reader smoke on mobile 390×844: João 1, legacy translations hidden, fallback and Workbox cache', async ({
  page,
  context,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  let blivreJhn1Requests = 0;

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  await context.route('**/api/bible/translations*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ configured: false, translations: [] }),
    });
  });

  await context.route('https://bible-api.com/data', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(MOCK_CATALOG_BIBLE_API),
    });
  });

  await context.route('https://bible-api.com/data/*/JHN/1', async (route) => {
    const url = route.request().url();
    const match = url.match(/\/data\/([^/]+)\/JHN\/1$/);
    const id = match?.[1] ?? 'blivre';
    if (id === 'blivre') {
      blivreJhn1Requests += 1;
    }
    const payload = MOCK_CHAPTERS[id] ?? MOCK_CHAPTERS.blivre;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(payload),
    });
  });

  await context.route('https://bible-api.com/data/blivre/JHN/2', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({
        translation: { identifier: 'blivre', name: 'Bíblia Livre', language_code: 'por' },
        verses: [{ verse: 1, text: 'E, ao terceiro dia, fizeram-se umas bodas em Caná da Galileia.' }],
      }),
    });
  });

  await context.route('https://bible.helloao.org/api/available_translations.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ translations: [] }),
    });
  });

  await page.goto('/');

  // 1. João 1 loads in Portuguese
  await expect(page.getByText('No princípio era o Verbo')).toBeVisible();
  await expect(page.getByRole('button', { name: /Referência atual: João 1/i })).toBeVisible();

  // 2. Manifest is linked and valid
  const manifestData = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link) return null;
    const href = link.getAttribute('href');
    if (!href) return null;
    const res = await fetch(href);
    if (!res.ok) return null;
    return res.json();
  });
  expect(manifestData?.display).toBe('standalone');
  expect(manifestData?.icons?.some((icon: { sizes: string }) => icon.sizes === '192x192')).toBe(
    true,
  );
  expect(
    manifestData?.icons?.some(
      (icon: { sizes: string; purpose?: string }) =>
        icon.sizes === '512x512' && icon.purpose === 'any',
    ),
  ).toBe(true);
  expect(
    manifestData?.icons?.some((icon: { purpose?: string }) => icon.purpose === 'maskable'),
  ).toBe(true);

  // 3. No horizontal overflow on mobile 390×844
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);

  // 4. Touch targets >= 44px on header and bottom navigation buttons
  const smallTargets = await page.evaluate(() => {
    const elements = Array.from(document.querySelectorAll('header button, nav button'));
    return elements
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          label: el.getAttribute('aria-label') || el.textContent?.trim() || 'button',
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      })
      .filter((item) => item.width < 44 || item.height < 44);
  });
  expect(smallTargets).toEqual([]);

  // 5. Performance measure recorded locally (OKR-4)
  const measureCount = await page.evaluate(
    () => performance.getEntriesByName('bible:load-chapter').length,
  );
  expect(measureCount).toBeGreaterThanOrEqual(1);

  // 6. Wait for Service Worker to become active and control the page
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  // Reload once so the page is controlled by the active Service Worker
  await page.reload();
  await expect(page.getByText('No princípio era o Verbo')).toBeVisible();

  // Wait until SW actually controls this client
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  // With VITE_ENABLE_LEGACY_TRANSLATIONS=false and API.Bible unconfigured:
  // legacy ES/EN translations are hidden while fallback Bíblia Livre + Pe. Matos Soares remain visible
  await page.getByRole('button', { name: /Tradução atual:/i }).click();
  const dialog = page.getByRole('dialog', { name: /Escolher Bíblia/i });
  await expect(dialog.getByText('Reina Valera 1909')).toHaveCount(0);
  await expect(dialog.getByText('World English Bible')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: /Bíblia Livre.*BLivre/i })).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: /Bíblia Pe\. Matos Soares \(1956\)/i }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Fechar seletor de tradução/i }).click();

  // Navigate to João 2 and back to João 1 to confirm Workbox cache hit <= 500ms
  const requestsBeforeNav = blivreJhn1Requests;
  await page.getByRole('button', { name: /Próximo capítulo/i }).first().click();
  await expect(page.getByText('fizeram-se umas bodas em Caná da Galileia')).toBeVisible();

  await page.evaluate(() => {
    performance.clearMeasures('bible:load-chapter');
  });
  await page.getByRole('button', { name: /Capítulo anterior/i }).first().click();
  await expect(page.getByText('No princípio era o Verbo')).toBeVisible();
  expect(blivreJhn1Requests).toBe(requestsBeforeNav);

  // Verify Workbox cached chapter in bible-chapters-v1
  const cachedChapterKeys = await page.evaluate(async () => {
    const cache = await caches.open('bible-chapters-v1');
    const keys = await cache.keys();
    return keys.map((req) => req.url);
  });
  expect(
    cachedChapterKeys.some((url) => url.includes('bible-api.com/data/blivre/JHN/1')),
  ).toBe(true);

  const loadMeasureDuration = await page.evaluate(() => {
    const entries = performance.getEntriesByName('bible:load-chapter');
    const last = entries[entries.length - 1];
    return last ? last.duration : -1;
  });
  expect(loadMeasureDuration).toBeGreaterThanOrEqual(0);
  expect(loadMeasureDuration).toBeLessThanOrEqual(500);

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('API.Bible proxy configured: promotes new device to NTLH with SBB attribution, preserves manual choice, and caches chapter <= 500ms', async ({
  page,
  context,
}) => {
  const NTLH_ID = 'acef2bc597c450a1-01';
  const SBB_COPYRIGHT = '© Sociedade Bíblica do Brasil (NTLH)';
  const TB_ID = '75a75f8742d7f40f-01';
  const TB_COPYRIGHT = 'Tradução Brasileira (via API.Bible)';
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  let failApiBibleChapterNetwork = false;

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  await context.route('https://bible-api.com/data', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(MOCK_CATALOG_BIBLE_API),
    });
  });

  await context.route('https://bible-api.com/data/*/JHN/1', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(MOCK_CHAPTERS.blivre),
    });
  });

  await context.route('https://bible.helloao.org/api/available_translations.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ translations: [] }),
    });
  });

  await context.route('**/api/bible/translations*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        configured: true,
        translations: [
          {
            id: NTLH_ID,
            name: 'Nova Tradução na Linguagem de Hoje',
            shortName: 'NTLH',
            language: 'pt',
            scope: 'full',
            bookCount: 66,
            copyright: SBB_COPYRIGHT,
          },
          {
            id: TB_ID,
            name: 'Tradução Brasileira',
            shortName: 'TB',
            language: 'pt',
            scope: 'full',
            bookCount: 66,
            copyright: TB_COPYRIGHT,
          },
        ],
      }),
    });
  });

  await context.route('**/api/bible/books*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        books: [
          { id: 'GEN', name: 'Gênesis', testament: 'AT', canon: 'proto', chapters: 50 },
          { id: 'JHN', name: 'João', testament: 'NT', canon: 'proto', chapters: 21 },
        ],
      }),
    });
  });

  await context.route('**/api/bible/chapter*', async (route) => {
    if (failApiBibleChapterNetwork) {
      await route.abort('failed');
      return;
    }
    const parsed = new URL(route.request().url());
    const bibleId = parsed.searchParams.get('bibleId') ?? NTLH_ID;
    const isTb = bibleId === TB_ID;
    const label = isTb ? 'TB' : 'NTLH';
    const copyright = isTb ? TB_COPYRIGHT : SBB_COPYRIGHT;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        verses: [
          { number: 1, text: `Texto ${label} simulado para João 1:1.` },
          { number: 2, text: `Texto ${label} simulado para João 1:2.` },
        ],
        copyright,
      }),
    });
  });

  await page.goto('/');

  // 1. Automatically promoted to NTLH with SBB attribution in footer
  await expect(page.getByRole('button', { name: /Tradução atual: NTLH · PT/i })).toBeVisible();
  await expect(page.getByText('Texto NTLH simulado para João 1:1.')).toBeVisible();
  await expect(page.getByTestId('chapter-attribution')).toContainText(SBB_COPYRIGHT);

  // 2. Wait for Service Worker to become active and control this client
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByText('Texto NTLH simulado para João 1:1.')).toBeVisible();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  // Verify Workbox cached /api/bible/chapter in api-bible-chapters-v1
  await expect
    .poll(async () =>
      page.evaluate(async () => {
        const cache = await caches.open('api-bible-chapters-v1');
        const keys = await cache.keys();
        return keys.some((req) => req.url.includes('/api/bible/chapter'));
      }),
    )
    .toBe(true);

  // 3. NTLH appears first in Português, Pe. Matos Soares appears, and legacy Bíblia Livre is hidden
  await page.getByRole('button', { name: /Tradução atual:/i }).click();
  const dialog = page.getByRole('dialog', { name: /Escolher Bíblia/i });
  const ptButtons = dialog.getByRole('region', { name: 'Português' }).getByRole('button');
  await expect(ptButtons.first()).toContainText('Nova Tradução na Linguagem de Hoje');
  await expect(
    dialog.getByRole('button', { name: /Bíblia Pe\. Matos Soares \(1956\)/i }),
  ).toBeVisible();
  await expect(dialog.getByRole('button', { name: /Bíblia Livre/i })).toHaveCount(0);

  // 4. Manual switch to TB is preserved after reload (no second promotion to NTLH)
  await dialog.getByRole('button', { name: /Tradução Brasileira.*TB/i }).click();
  await expect(page.getByRole('button', { name: /Tradução atual: TB · PT/i })).toBeVisible();
  await expect(page.getByText('Texto TB simulado para João 1:1.')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: /Tradução atual: TB · PT/i })).toBeVisible();
  await expect(page.getByText('Texto TB simulado para João 1:1.')).toBeVisible();

  // 5. Abort /api/bible/chapter* network and re-select NTLH -> served from api-bible-chapters-v1 <= 500ms
  failApiBibleChapterNetwork = true;
  await page.evaluate(() => {
    performance.clearMeasures('bible:load-chapter');
  });
  await page.getByRole('button', { name: /Tradução atual:/i }).click();
  await page
    .getByRole('dialog', { name: /Escolher Bíblia/i })
    .getByRole('button', { name: /Nova Tradução na Linguagem de Hoje/i })
    .click();
  await expect(page.getByText('Texto NTLH simulado para João 1:1.')).toBeVisible();

  const duration = await page.evaluate(() => {
    const entries = performance.getEntriesByName('bible:load-chapter');
    const last = entries[entries.length - 1];
    return last ? last.duration : -1;
  });
  expect(duration).toBeGreaterThanOrEqual(0);
  expect(duration).toBeLessThanOrEqual(500);

  const unexpectedConsoleErrors = consoleErrors.filter(
    (msg) => !msg.includes('Failed to load resource') && !msg.includes('net::ERR_FAILED'),
  );
  expect(unexpectedConsoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('Pe. Matos Soares (1956) in Bible reader: lists in PT after full translations, scopes ReferenceSheet to 7 books, and reads offline from pd-bible-pt-v2 with 0 external calls', async ({
  page,
  context,
}) => {
  const MATOS_ATTRIBUTION =
    'Bíblia Sagrada — Tradução Pe. Matos Soares (Domínio público / CC0, via bibliacatolica/biblia, ortografia AO90)';
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  let blockExternal = false;
  const externalCallsAfterSelect: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  await context.route('https://bible-api.com/**', async (route) => {
    if (blockExternal) {
      externalCallsAfterSelect.push(route.request().url());
      await route.abort('failed');
      return;
    }
    const url = route.request().url();
    if (url.includes('/data/')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(MOCK_CHAPTERS.blivre),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(MOCK_CATALOG_BIBLE_API),
    });
  });

  await context.route('https://bible.helloao.org/**', async (route) => {
    if (blockExternal) {
      externalCallsAfterSelect.push(route.request().url());
      await route.abort('failed');
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ translations: [] }),
    });
  });

  await context.route('**/api/bible/**', async (route) => {
    if (blockExternal) {
      externalCallsAfterSelect.push(route.request().url());
      await route.abort('failed');
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ configured: false, translations: [] }),
    });
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'João 1' })).toBeVisible();

  // Wait for Service Worker to control this client so pd-bible-pt-v2 caches /pd-bible/pt/*.json
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'João 1' })).toBeVisible();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  // Open translation selector and verify local-pd:matos-soares details
  await page.getByRole('button', { name: /Tradução atual:/i }).click();
  const dialog = page.getByRole('dialog', { name: /Escolher Bíblia/i });
  const ptSection = dialog.getByRole('region', { name: 'Português' });
  const matosButton = ptSection.getByRole('button', {
    name: /Bíblia Pe\. Matos Soares \(1956\)/i,
  });
  await expect(ptSection.getByRole('button').last()).toContainText(
    'Bíblia Pe. Matos Soares (1956)',
  );
  await expect(matosButton).toContainText('Domínio público local');
  await expect(ptSection).toContainText('CC0 1.0');
  await expect(ptSection).toContainText(MATOS_ATTRIBUTION);

  // Block all external calls before selecting Matos Soares
  blockExternal = true;
  await matosButton.click();

  // Reference adjusts JHN 1 -> TOB 1 without NOT_FOUND alert flash
  await expect(page.getByRole('heading', { name: 'Tobias 1' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('Tobias 1');
  await expect(page.getByTestId('chapter-attribution')).toContainText('CC0 1.0');
  await expect(page.getByTestId('chapter-attribution')).not.toContainText(
    'Licenciada via API.Bible',
  );
  await expect(page.getByTestId('chapter-attribution')).toContainText(MATOS_ATTRIBUTION);

  // ReferenceSheet lists only the 7 deuterocanonical books
  await page.getByRole('button', { name: /Referência atual:/i }).click();
  const refDialog = page.getByRole('dialog', { name: /Selecionar livro/i });
  for (const name of [
    'Tobias',
    'Judite',
    '1 Macabeus',
    '2 Macabeus',
    'Sabedoria',
    'Eclesiástico',
    'Baruc',
  ]) {
    await expect(refDialog.getByRole('button', { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  await expect(refDialog.getByRole('button', { name: /^Gênesis/ })).toHaveCount(0);
  await expect(refDialog.getByRole('button', { name: /^João/ })).toHaveCount(0);

  // Navigate to Sabedoria 1 from local JSON
  await refDialog.getByRole('button', { name: /^Sabedoria/ }).click();
  await refDialog.getByRole('button', { name: 'Capítulo 1', exact: true }).click();
  await refDialog.getByRole('button', { name: 'Abrir capítulo inteiro' }).click();

  await expect(page.getByRole('heading', { name: 'Sabedoria 1' })).toBeVisible();
  await expect(page.getByTestId('chapter-attribution')).toContainText(MATOS_ATTRIBUTION);

  // Verify Workbox cached /pd-bible/pt/WIS.json in pd-bible-pt-v2
  await expect
    .poll(async () =>
      page.evaluate(async () => {
        const cache = await caches.open('pd-bible-pt-v2');
        const keys = await cache.keys();
        return keys.some((req) => req.url.includes('/pd-bible/pt/WIS.json'));
      }),
    )
    .toBe(true);

  // Reload with external APIs still blocked -> persists active-translation and renders offline
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sabedoria 1' })).toBeVisible();
  await expect(page.getByTestId('chapter-attribution')).toContainText('CC0 1.0');
  await expect(page.getByTestId('chapter-attribution')).not.toContainText(
    'Licenciada via API.Bible',
  );
  await expect(page.getByTestId('chapter-attribution')).toContainText(MATOS_ATTRIBUTION);

  const unexpectedExternal = externalCallsAfterSelect.filter(
    (url) => !url.includes('/api/bible/translations') && !url.includes('available_translations') && !url.endsWith('/data'),
  );
  expect(unexpectedExternal).toEqual([]);
  const unexpectedConsoleErrors = consoleErrors.filter(
    (msg) => !msg.includes('Failed to load resource') && !msg.includes('net::ERR_FAILED'),
  );
  expect(unexpectedConsoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
