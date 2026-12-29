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
  ],
};

function buildMockVerses(bookName: string, count = 80) {
  return Array.from({ length: count }, (_, idx) => ({
    verse: idx + 1,
    text: `${bookName} versículo ${idx + 1}: Palavra do Senhor proclamada na liturgia de hoje.`,
  }));
}

test('liturgy page on mobile 390×844: weekday/Sunday tabs, carousel sync, date nav, Aa 26px/themes, and recoverable error', async ({
  page,
  context,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  let failNextRequest = false;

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

  await context.route('https://bible.helloao.org/api/available_translations.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ translations: [] }),
    });
  });

  const DEUTERO_BOOKS = new Set(['TOB', 'JDT', 'WIS', 'SIR', 'BAR', '1MA', '2MA']);

  await context.route('https://bible-api.com/data/blivre/**', async (route) => {
    if (failNextRequest) {
      failNextRequest = false;
      await route.abort('failed');
      return;
    }
    const url = route.request().url();
    const match = url.match(/\/data\/blivre\/([^/]+)\/(\d+)$/);
    const bookId = match?.[1] ?? 'GEN';
    if (DEUTERO_BOOKS.has(bookId.toUpperCase())) {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({ error: 'not found' }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({
        translation: { identifier: 'blivre', name: 'Bíblia Livre', language_code: 'por' },
        verses: buildMockVerses(bookId, 80),
      }),
    });
  });

  // 1. Open /liturgia directly
  await page.goto('/liturgia');
  await expect(page.getByRole('tablist', { name: 'Leituras do dia' })).toBeVisible();

  // Touch targets >= 44×44px on header, nav, date controls and tabs
  const smallTargets = await page.evaluate(() => {
    const elements = Array.from(
      document.querySelectorAll('header button, nav button, [role="tablist"] button, main button'),
    );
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

  // Single-line pill tabs without horizontal scrollbar
  const tablistOverflow = await page.evaluate(() => {
    const list = document.querySelector('[role="tablist"]');
    if (!list) return { scrollWidth: 1, clientWidth: 0 };
    return {
      scrollWidth: list.scrollWidth,
      clientWidth: list.clientWidth,
    };
  });
  expect(tablistOverflow.scrollWidth).toBeLessThanOrEqual(tablistOverflow.clientWidth);

  // Zero horizontal overflow at default viewport 390×844
  const initialOverflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(initialOverflow.scrollWidth).toBeLessThanOrEqual(initialOverflow.clientWidth);

  // 2. Navigate to a Sunday (2026-12-20) -> 4 readings (includes 2ª Leitura)
  await page.getByLabel('Escolher data').fill('2026-12-20');
  await expect(page.getByRole('tab')).toHaveCount(4);
  await expect(page.getByRole('tab', { name: '2ª Leitura' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hoje' })).toBeVisible();

  const sundayTabOverflow = await page.evaluate(() => {
    const list = document.querySelector('[role="tablist"]');
    if (!list) return { scrollWidth: 1, clientWidth: 0 };
    return {
      scrollWidth: list.scrollWidth,
      clientWidth: list.clientWidth,
    };
  });
  expect(sundayTabOverflow.scrollWidth).toBeLessThanOrEqual(sundayTabOverflow.clientWidth);

  // 3. Synchronize tab click -> carousel scroll, and carousel scroll -> active tab
  await page.getByRole('tab', { name: 'Evangelho' }).click();
  await expect(page.getByRole('tab', { name: 'Evangelho' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const el = document.querySelector('[data-testid="liturgy-carousel"]');
        if (!el || el.clientWidth === 0) return false;
        return Math.round(el.scrollLeft / el.clientWidth) === 3;
      }),
    )
    .toBe(true);

  await page.evaluate(() => {
    const el = document.querySelector('[data-testid="liturgy-carousel"]');
    if (el) {
      el.scrollTo({ left: 0, behavior: 'auto' });
    }
  });
  await expect(page.getByRole('tab', { name: '1ª Leitura' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  // 4. Open Aa preferences, increase font to 26px and test Claro / Sépia / Noturno tokens
  await page.getByRole('button', { name: 'Preferências de leitura' }).click();
  const dialog = page.getByRole('dialog', { name: 'Preferências de leitura' });
  await expect(dialog).toBeVisible();

  const incBtn = dialog.getByRole('button', { name: 'Aumentar tamanho da fonte' });
  for (let i = 0; i < 4; i += 1) {
    await incBtn.click();
  }
  await expect(dialog.getByTestId('font-size-value')).toHaveText('26px');

  await dialog.getByRole('button', { name: 'Claro' }).click();
  expect(
    await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      bg: document.documentElement.style.getPropertyValue('--reading-bg'),
      fg: document.documentElement.style.getPropertyValue('--reading-fg'),
      fontSize: document.documentElement.style.getPropertyValue('--reading-font-size'),
    })),
  ).toEqual({
    theme: 'light',
    bg: '#F8FAFC',
    fg: '#0F172A',
    fontSize: '26px',
  });

  await dialog.getByRole('button', { name: 'Sépia' }).click();
  expect(
    await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      bg: document.documentElement.style.getPropertyValue('--reading-bg'),
      fg: document.documentElement.style.getPropertyValue('--reading-fg'),
      fontSize: document.documentElement.style.getPropertyValue('--reading-font-size'),
    })),
  ).toEqual({
    theme: 'sepia',
    bg: '#F4ECD8',
    fg: '#3B2F23',
    fontSize: '26px',
  });

  await dialog.getByRole('button', { name: 'Noturno' }).click();
  expect(
    await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      bg: document.documentElement.style.getPropertyValue('--reading-bg'),
      fg: document.documentElement.style.getPropertyValue('--reading-fg'),
      fontSize: document.documentElement.style.getPropertyValue('--reading-font-size'),
    })),
  ).toEqual({
    theme: 'dark',
    bg: '#141619',
    fg: '#ECEAE4',
    fontSize: '26px',
  });

  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();

  // Zero horizontal overflow at 26px on 390×844
  const overflowAt26px = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflowAt26px.scrollWidth).toBeLessThanOrEqual(overflowAt26px.clientWidth);

  // 5. Trigger recoverable network error on next date change and retry
  failNextRequest = true;
  await page.getByRole('button', { name: 'Próximo dia' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText('Não foi possível carregar a liturgia')).toBeVisible();

  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByRole('tablist', { name: 'Leituras do dia' })).toBeVisible();

  // 5b. Navigate to deuterocanonical Sunday (2026-12-27, Sagrada Família, SIR) -> local Pe. Matos Soares fallback
  await page.getByLabel('Escolher data').fill('2026-12-27');
  await expect(page.getByRole('heading', { name: 'Eclo 3,2-6.12-14' })).toBeVisible();
  await expect(page.getByText(/Ouvi, filhos, os preceitos do vosso pai/i)).toBeVisible();
  await expect(
    page.getByText(
      'Fonte aberta: Bíblia Sagrada — Tradução Pe. Matos Soares (Domínio público / CC0, via bibliacatolica/biblia, ortografia AO90)',
    ),
  ).toBeVisible();

  // 6. Return to today via "Hoje" button
  await page.getByRole('button', { name: 'Hoje' }).click();
  await expect(page.getByRole('button', { name: 'Hoje' })).not.toBeVisible();

  // Ignore the intentional failed-network console error from step 5
  const unexpectedConsoleErrors = consoleErrors.filter(
    (msg) => !msg.includes('Failed to load resource') && !msg.includes('net::ERR_FAILED'),
  );
  expect(unexpectedConsoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('liturgy page with API.Bible proxy: opens in NTLH with SBB attribution, routes deutero directly to Pe. Matos Soares, and syncs translation selector with Bible tab', async ({
  page,
  context,
}) => {
  const NTLH_ID = 'acef2bc597c450a1-01';
  const SBB_COPYRIGHT = '© Sociedade Bíblica do Brasil (NTLH)';
  const TB_ID = '75a75f8742d7f40f-01';
  const TB_COPYRIGHT = 'Tradução Brasileira (via API.Bible)';
  const requestedApiBibleBooks: string[] = [];
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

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

  await context.route('https://bible.helloao.org/api/available_translations.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ translations: [] }),
    });
  });

  await context.route('https://bible-api.com/data/blivre/**', async (route) => {
    const url = route.request().url();
    const match = url.match(/\/data\/blivre\/([^/]+)\/(\d+)$/);
    const bookId = match?.[1] ?? 'GEN';
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({
        translation: { identifier: 'blivre', name: 'Bíblia Livre', language_code: 'por' },
        verses: buildMockVerses(`BLivre-${bookId}`, 80),
      }),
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
          { id: 'JHN', name: 'João', testament: 'NT', canon: 'proto', chapters: 21 },
        ],
      }),
    });
  });

  await context.route('**/api/bible/chapter*', async (route) => {
    const parsed = new URL(route.request().url());
    const bibleId = parsed.searchParams.get('bibleId') ?? NTLH_ID;
    const bookId = parsed.searchParams.get('bookId') ?? 'GEN';
    const isTb = bibleId === TB_ID;
    const label = isTb ? 'TB' : 'NTLH';
    const copyright = isTb ? TB_COPYRIGHT : SBB_COPYRIGHT;
    requestedApiBibleBooks.push(bookId);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        verses: Array.from({ length: 80 }, (_, idx) => ({
          number: idx + 1,
          text: `${label} ${bookId} versículo ${idx + 1}.`,
        })),
        copyright,
      }),
    });
  });

  // 1. Open /liturgia directly -> promoted to NTLH with SBB attribution
  await page.goto('/liturgia');
  await expect(page.getByRole('button', { name: /Tradução atual: NTLH · PT/i })).toBeVisible();
  await expect(page.getByTestId('liturgy-attribution').first()).toContainText(SBB_COPYRIGHT);

  // 2. Navigate to deuterocanonical Sunday (2026-12-27, SIR) -> Pe. Matos Soares directly without calling /api/bible/chapter for SIR
  requestedApiBibleBooks.length = 0;
  await page.getByLabel('Escolher data').fill('2026-12-27');
  await expect(page.getByRole('heading', { name: 'Eclo 3,2-6.12-14' })).toBeVisible();
  await expect(page.getByText(/Ouvi, filhos, os preceitos do vosso pai/i)).toBeVisible();
  expect(requestedApiBibleBooks).not.toContain('SIR');

  // 3. Tap translation pill in Liturgy header -> legacy Bíblia Livre is hidden; switch to TB -> syncs to Bible tab
  await page.getByRole('button', { name: /Tradução atual: NTLH · PT/i }).click();
  const dialog = page.getByRole('dialog', { name: /Escolher Bíblia/i });
  await expect(dialog.getByRole('button', { name: /Bíblia Livre/i })).toHaveCount(0);
  await dialog.getByRole('button', { name: /Tradução Brasileira.*TB/i }).click();
  await expect(page.getByRole('button', { name: /Tradução atual: TB · PT/i })).toBeVisible();

  await page.getByRole('button', { name: 'Bíblia' }).click();
  await expect(page.getByRole('button', { name: /Tradução atual: TB · PT/i })).toBeVisible();
  await expect(page.getByText(/TB JHN versículo 1\./i)).toBeVisible();

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
