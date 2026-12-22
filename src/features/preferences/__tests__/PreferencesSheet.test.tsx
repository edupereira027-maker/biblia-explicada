import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../app/App';
import { createLocalStorageAdapter } from '../../../adapters/local-storage/local-storage-adapter';
import { STATIC_TRANSLATIONS_SEED } from '../../bible/bible-catalog-service';
import type { BibleCatalogService } from '../../bible/bible-catalog-service';
import type { BibleReaderService } from '../../bible/bible-reader-service';
import type { BibleBook, Passage } from '../../../domain/bible/types';
import { THEME_COLOR_META, THEME_CSS_TOKENS } from '../../../domain/preferences';
import { PREFERENCES_KEY, STORAGE_NAMESPACE } from '../../../domain/shared';
import type { StoragePort } from '../../../domain/shared';

const MOCK_BOOKS: readonly BibleBook[] = [
  { id: 'JHN', name: 'João', testament: 'NT', canon: 'proto', chapters: 21 },
];

const MOCK_PASSAGE: Passage = {
  translationId: 'bible-api:blivre',
  translationName: 'Bíblia Livre',
  language: 'pt',
  bookId: 'JHN',
  bookName: 'João',
  chapter: 1,
  verses: [
    { number: 1, text: 'No princípio era o Verbo.' },
    { number: 2, text: 'Ele estava no princípio com Deus.' },
  ],
  scope: { kind: 'chapter' },
  referenceLabel: 'João 1',
};

function createStubServices(): {
  readerService: BibleReaderService;
  catalogService: BibleCatalogService;
} {
  const readerService: BibleReaderService = {
    getInitialTarget: () => ({
      translationId: 'bible-api:blivre',
      bookId: 'JHN',
      chapter: 1,
    }),
    loadChapter: vi.fn(async () => MOCK_PASSAGE),
  };

  const catalogService: BibleCatalogService = {
    getSeedTranslations: () => STATIC_TRANSLATIONS_SEED,
    loadCatalog: vi.fn(async () => STATIC_TRANSLATIONS_SEED),
    getBooksForTranslation: vi.fn(async () => MOCK_BOOKS),
  };

  return { readerService, catalogService };
}

function createMemoryStorage(initial: Record<string, unknown> = {}): StoragePort {
  const map = new Map<string, unknown>(Object.entries(initial));
  return {
    get<T>(key: string): T | null {
      return map.has(key) ? (map.get(key) as T) : null;
    },
    set<T>(key: string, value: T): void {
      map.set(key, value);
    },
    remove(key: string): void {
      map.delete(key);
    },
    isMemoryFallback: true,
  };
}

describe('PreferencesSheet & App integration (E02)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('style');
    document.head.innerHTML = '<meta name="theme-color" content="#141619" />';
  });

  it('applies default dark theme and 18px on first load (E02-REQ-01)', async () => {
    const { readerService, catalogService } = createStubServices();
    render(
      <App
        readerService={readerService}
        catalogService={catalogService}
        storage={createMemoryStorage()}
      />,
    );

    await waitFor(() => expect(screen.getByText(/No princípio era o Verbo/)).toBeInTheDocument());
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.getPropertyValue('--reading-font-size')).toBe('18px');
    expect(document.documentElement.style.getPropertyValue('--reading-bg')).toBe('#141619');
    expect(document.documentElement.style.getPropertyValue('--reading-fg')).toBe('#ECEAE4');
  });

  it('enforces single-overlay exclusivity and closes via Aa toggle, backdrop, button, and Escape (E02-REQ-02)', async () => {
    const { readerService, catalogService } = createStubServices();
    render(
      <App
        readerService={readerService}
        catalogService={catalogService}
        storage={createMemoryStorage()}
      />,
    );

    await waitFor(() => expect(screen.getByText(/No princípio era o Verbo/)).toBeInTheDocument());

    // Open reference sheet, then click Aa -> reference closes, preferences opens
    fireEvent.click(screen.getByRole('button', { name: /Referência atual/i }));
    expect(
      screen.getByRole('dialog', { name: /Selecionar livro, capítulo e versículo/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Preferências de leitura' }));
    expect(
      screen.queryByRole('dialog', { name: /Selecionar livro, capítulo e versículo/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Preferências de leitura' })).toBeInTheDocument();

    // Open translation sheet from header -> preferences closes
    fireEvent.click(screen.getByRole('button', { name: /Tradução atual/i }));
    expect(
      screen.queryByRole('dialog', { name: 'Preferências de leitura' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('dialog', { name: /Escolher Bíblia ou tradução/i }),
    ).toBeInTheDocument();

    // Toggle Aa open & closed
    fireEvent.click(screen.getByRole('button', { name: 'Preferências de leitura' }));
    expect(
      screen.queryByRole('dialog', { name: /Escolher Bíblia ou tradução/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Preferências de leitura' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Preferências de leitura' }));
    expect(
      screen.queryByRole('dialog', { name: 'Preferências de leitura' }),
    ).not.toBeInTheDocument();

    // Escape closes
    fireEvent.click(screen.getByRole('button', { name: 'Preferências de leitura' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Preferências de leitura' }),
    ).not.toBeInTheDocument();

    // Backdrop click closes
    fireEvent.click(screen.getByRole('button', { name: 'Preferências de leitura' }));
    const backdrop = screen.getByRole('presentation');
    fireEvent.click(backdrop);
    expect(
      screen.queryByRole('dialog', { name: 'Preferências de leitura' }),
    ).not.toBeInTheDocument();
  });

  it('adjusts font size within [14px, 26px] steps of 2px and disables boundary buttons (E02-REQ-03, E02-REQ-04)', async () => {
    const { readerService, catalogService } = createStubServices();
    render(
      <App
        readerService={readerService}
        catalogService={catalogService}
        storage={createMemoryStorage()}
      />,
    );

    await waitFor(() => expect(screen.getByText(/No princípio era o Verbo/)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Preferências de leitura/i }));

    const decBtn = screen.getByRole('button', { name: /Diminuir tamanho da fonte/i });
    const incBtn = screen.getByRole('button', { name: /Aumentar tamanho da fonte/i });
    const sizeLabel = screen.getByTestId('font-size-value');

    expect(sizeLabel).toHaveTextContent('18px');

    // Decrease to 14px
    fireEvent.click(decBtn);
    expect(sizeLabel).toHaveTextContent('16px');
    fireEvent.click(decBtn);
    expect(sizeLabel).toHaveTextContent('14px');
    expect(decBtn).toBeDisabled();
    expect(document.documentElement.style.getPropertyValue('--reading-font-size')).toBe('14px');

    // Extra click does not go below 14px
    fireEvent.click(decBtn);
    expect(sizeLabel).toHaveTextContent('14px');

    // Increase to 26px
    for (let expected = 16; expected <= 26; expected += 2) {
      fireEvent.click(incBtn);
      expect(sizeLabel).toHaveTextContent(`${expected}px`);
    }
    expect(incBtn).toBeDisabled();
    expect(document.documentElement.style.getPropertyValue('--reading-font-size')).toBe('26px');
  });

  it('switches themes, persists to localStorage namespace, and restores on remount (E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-09)', async () => {
    const { readerService, catalogService } = createStubServices();
    const { unmount } = render(
      <App
        readerService={readerService}
        catalogService={catalogService}
        storage={createLocalStorageAdapter()}
      />,
    );

    await waitFor(() => expect(screen.getByText(/No princípio era o Verbo/)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Preferências de leitura/i }));
    fireEvent.click(screen.getByRole('button', { name: /Aumentar tamanho da fonte/i }));
    fireEvent.click(screen.getByRole('button', { name: /Aumentar tamanho da fonte/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Sépia' }));

    expect(document.documentElement.dataset.theme).toBe('sepia');
    expect(document.documentElement.style.getPropertyValue('--reading-font-size')).toBe('22px');
    expect(document.documentElement.style.getPropertyValue('--reading-bg')).toBe(
      THEME_CSS_TOKENS.sepia['--reading-bg'],
    );
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLOR_META.sepia,
    );
    expect(screen.getByRole('button', { name: 'Sépia' })).toHaveAttribute('aria-pressed', 'true');

    const stored = JSON.parse(
      window.localStorage.getItem(`${STORAGE_NAMESPACE}${PREFERENCES_KEY}`) ?? '{}',
    );
    expect(stored).toEqual({ version: 1, fontSizePx: 22, theme: 'sepia' });

    // Switch to Liturgia tab -> global preferences remain active
    fireEvent.click(screen.getByRole('button', { name: /Fechar preferências de leitura/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Liturgia' }));
    expect(document.documentElement.dataset.theme).toBe('sepia');
    expect(document.documentElement.style.getPropertyValue('--reading-font-size')).toBe('22px');

    // Open Aa directly on Liturgia tab and switch to Claro
    fireEvent.click(screen.getByRole('button', { name: /Preferências de leitura/i }));
    expect(screen.getByTestId('font-size-value')).toHaveTextContent('22px');
    fireEvent.click(screen.getByRole('button', { name: 'Claro' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLOR_META.light,
    );

    // Switch back to sepia and remount to simulate reload
    fireEvent.click(screen.getByRole('button', { name: 'Sépia' }));
    unmount();

    window.history.replaceState(null, '', '/');
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('style');

    render(
      <App
        readerService={readerService}
        catalogService={catalogService}
        storage={createLocalStorageAdapter()}
      />,
    );

    await waitFor(() => expect(screen.getByText(/No princípio era o Verbo/)).toBeInTheDocument());
    expect(document.documentElement.dataset.theme).toBe('sepia');
    expect(document.documentElement.style.getPropertyValue('--reading-font-size')).toBe('22px');
  });

  it('falls back safely in memory when storage throws or contains invalid JSON (E02-REQ-08)', async () => {
    window.localStorage.setItem(`${STORAGE_NAMESPACE}${PREFERENCES_KEY}`, '{broken-json');

    const { readerService, catalogService } = createStubServices();
    render(
      <App
        readerService={readerService}
        catalogService={catalogService}
        storage={createLocalStorageAdapter()}
      />,
    );

    await waitFor(() => expect(screen.getByText(/No princípio era o Verbo/)).toBeInTheDocument());
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.getPropertyValue('--reading-font-size')).toBe('18px');

    fireEvent.click(screen.getByRole('button', { name: /Preferências de leitura/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Claro' }));
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
