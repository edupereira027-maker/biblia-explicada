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

const MOCK_CHAPTER = {
  translation: { identifier: 'blivre', name: 'Bíblia Livre', language_code: 'por' },
  verses: [
    {
      verse: 1,
      text: 'No princípio era o Verbo, e o Verbo estava com Deus, e o Verbo era Deus.',
    },
    { verse: 2, text: 'Ele estava no princípio com Deus.' },
    {
      verse: 3,
      text: 'Todas as coisas foram feitas por ele, e sem ele nada do que foi feito se fez.',
    },
    { verse: 4, text: 'Nele estava a vida, e a vida era a luz dos homens.' },
  ],
};

test('reading preferences on mobile 390×844: font 14px–26px, themes, reload persistence, and global tabs', async ({
  page,
  context,
}) => {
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
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(MOCK_CHAPTER),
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
  await expect(page.getByText('No princípio era o Verbo')).toBeVisible();

  // Default dark theme & 18px
  const initialState = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    fontSize: document.documentElement.style.getPropertyValue('--reading-font-size'),
    bg: document.documentElement.style.getPropertyValue('--reading-bg'),
  }));
  expect(initialState).toEqual({
    theme: 'dark',
    fontSize: '18px',
    bg: '#141619',
  });

  // Open Aa preferences sheet
  await page.getByRole('button', { name: 'Preferências de leitura' }).click();
  const dialog = page.getByRole('dialog', { name: 'Preferências de leitura' });
  await expect(dialog).toBeVisible();

  // Increase font to 26px (4 steps from 18px)
  const incBtn = dialog.getByRole('button', { name: 'Aumentar tamanho da fonte' });
  for (let i = 0; i < 4; i += 1) {
    await incBtn.click();
  }
  await expect(dialog.getByTestId('font-size-value')).toHaveText('26px');
  await expect(incBtn).toBeDisabled();

  // Verify touch targets >= 44×44px inside header, nav, and preferences dialog
  const smallTargets = await page.evaluate(() => {
    const elements = Array.from(
      document.querySelectorAll('header button, nav button, [role="dialog"] button'),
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

  // Zero horizontal overflow at 26px on 390×844 with sheet open
  const overflowWithSheet = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflowWithSheet.scrollWidth).toBeLessThanOrEqual(overflowWithSheet.clientWidth);

  // Switch Claro -> Sépia
  await dialog.getByRole('button', { name: 'Claro' }).click();
  expect(
    await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      bg: document.documentElement.style.getPropertyValue('--reading-bg'),
      meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
    })),
  ).toEqual({
    theme: 'light',
    bg: '#F8FAFC',
    meta: '#F8FAFC',
  });

  await dialog.getByRole('button', { name: 'Sépia' }).click();
  expect(
    await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      bg: document.documentElement.style.getPropertyValue('--reading-bg'),
      meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
    })),
  ).toEqual({
    theme: 'sepia',
    bg: '#F4ECD8',
    meta: '#F4ECD8',
  });

  // Close sheet and verify zero horizontal overflow on reading view at 26px
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  const overflowReading = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflowReading.scrollWidth).toBeLessThanOrEqual(overflowReading.clientWidth);

  // Switch to Liturgia tab -> preferences remain active
  await page.getByRole('button', { name: 'Liturgia' }).click();
  expect(
    await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      fontSize: document.documentElement.style.getPropertyValue('--reading-font-size'),
    })),
  ).toEqual({
    theme: 'sepia',
    fontSize: '26px',
  });

  // Verify localStorage persistence and reload restoration
  const storedRaw = await page.evaluate(() =>
    window.localStorage.getItem('biblia_explicada:v1:preferences'),
  );
  expect(JSON.parse(storedRaw ?? '{}')).toEqual({
    version: 1,
    fontSizePx: 26,
    theme: 'sepia',
  });

  await page.goto('/');
  await expect(page.getByText('No princípio era o Verbo')).toBeVisible();
  expect(
    await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      fontSize: document.documentElement.style.getPropertyValue('--reading-font-size'),
      bg: document.documentElement.style.getPropertyValue('--reading-bg'),
      meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
    })),
  ).toEqual({
    theme: 'sepia',
    fontSize: '26px',
    bg: '#F4ECD8',
    meta: '#F4ECD8',
  });

  // Verify A− down to 14px (disabled) and switching back to Noturno
  await page.getByRole('button', { name: 'Preferências de leitura' }).click();
  await expect(dialog).toBeVisible();
  const decBtn = dialog.getByRole('button', { name: 'Diminuir tamanho da fonte' });
  for (let i = 0; i < 6; i += 1) {
    await decBtn.click();
  }
  await expect(dialog.getByTestId('font-size-value')).toHaveText('14px');
  await expect(decBtn).toBeDisabled();
  expect(
    await page.evaluate(() => document.documentElement.style.getPropertyValue('--reading-font-size')),
  ).toBe('14px');

  await dialog.getByRole('button', { name: 'Noturno' }).click();
  expect(
    await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      bg: document.documentElement.style.getPropertyValue('--reading-bg'),
      meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
    })),
  ).toEqual({
    theme: 'dark',
    bg: '#141619',
    meta: '#141619',
  });
});
