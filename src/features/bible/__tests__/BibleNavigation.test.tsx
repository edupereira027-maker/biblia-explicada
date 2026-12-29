import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LOCAL_PD_DEUTERO_BOOK_IDS,
  MATOS_SOARES_ATTRIBUTION,
  MATOS_SOARES_LICENSE,
  MATOS_SOARES_LICENSE_URL,
  MATOS_SOARES_RAW_ID,
  MATOS_SOARES_TRANSLATION_ID,
  MATOS_SOARES_TRANSLATION_NAME,
} from '../../../adapters/pd-local/local-pd-bible-provider';
import { App } from '../../../app/App';
import { getBookById, getBooksForScope } from '../../../domain/bible/books';
import type { Passage, Translation, TranslationId, UsfmBookId } from '../../../domain/bible/types';
import { AppError } from '../../../domain/shared/app-error';
import {
  ACTIVE_TRANSLATION_KEY,
  LAST_READING_KEY,
  STORAGE_NAMESPACE,
} from '../../../domain/shared/storage-port';
import {
  STATIC_TRANSLATIONS_SEED,
  type BibleCatalogService,
} from '../bible-catalog-service';
import type { BibleReaderService, ReadingTarget } from '../bible-reader-service';

function makePassage(
  translationId: TranslationId,
  bookId: UsfmBookId,
  chapter: number,
  versesCount = 6,
): Passage {
  const book = getBookById(bookId);
  const language = translationId.includes('spa')
    ? 'es'
    : translationId.includes('web') || translationId.includes('kjv') || translationId.includes('BSB')
      ? 'en'
      : 'pt';
  const translationName =
    STATIC_TRANSLATIONS_SEED.find((t) => t.id === translationId)?.name ?? translationId;
  return {
    translationId,
    translationName,
    language,
    bookId,
    bookName: book?.name ?? bookId,
    chapter,
    scope: { kind: 'chapter' },
    referenceLabel: `${book?.name ?? bookId} ${chapter}`,
    verses: Array.from({ length: versesCount }, (_, index) => ({
      number: index + 1,
      text: `Texto de teste ${bookId} ${chapter}:${index + 1} (${translationId}).`,
    })),
  };
}

function makeCatalogService(
  seed: readonly Translation[] = STATIC_TRANSLATIONS_SEED,
  remoteTranslations?: readonly Translation[],
): BibleCatalogService {
  return {
    getSeedTranslations: () => seed,
    loadCatalog: vi.fn().mockResolvedValue(remoteTranslations ?? seed),
    getBooksForTranslation: vi.fn().mockImplementation(async (translationId: TranslationId) => {
      const found = (remoteTranslations ?? seed).find((t) => t.id === translationId);
      return getBooksForScope(found?.scope ?? 'full');
    }),
  };
}

describe('Bible navigation, translations & edge cases', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
    window.localStorage.clear();
  });

  it('exibe traduções abertas agrupadas em PT, ES e EN com fonte indicada e troca preservando referência USFM', async () => {
    const initial: ReadingTarget = {
      translationId: 'bible-api:blivre',
      bookId: 'JHN',
      chapter: 15,
    };

    const loadChapter = vi.fn().mockImplementation(async (target: ReadingTarget) => {
      const passage = makePassage(target.translationId, target.bookId, target.chapter);
      window.localStorage.setItem(
        LAST_READING_KEY,
        JSON.stringify({
          version: 1,
          translationId: passage.translationId,
          bookId: passage.bookId,
          chapter: passage.chapter,
          updatedAt: new Date().toISOString(),
        }),
      );
      return passage;
    });

    const readerService: BibleReaderService = {
      getInitialTarget: () => initial,
      loadChapter,
    };

    const catalogWithPartial = makeCatalogService(STATIC_TRANSLATIONS_SEED, [
      ...STATIC_TRANSLATIONS_SEED,
      {
        id: 'helloao:eng_partial',
        source: 'helloao',
        rawId: 'eng_partial',
        language: 'en',
        name: 'Partial Translation',
        shortName: 'PART',
        scope: 'nt-only',
        bookCount: 4,
        license: 'PD',
        requiresAttribution: false,
      },
    ]);

    render(<App readerService={readerService} catalogService={catalogWithPartial} />);
    expect(await screen.findByRole('heading', { name: 'João 15' })).toBeInTheDocument();

    // Abre seletor de tradução
    fireEvent.click(screen.getByRole('button', { name: /Tradução atual/i }));
    const dialog = screen.getByRole('dialog', { name: /Escolher Bíblia/i });

    expect(within(dialog).getByRole('heading', { name: 'Português' })).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'Español' })).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'English' })).toBeInTheDocument();
    expect(within(dialog).queryByText(/Partial Translation/i)).not.toBeInTheDocument();
    expect(within(dialog).getAllByText(/Bible-API\.com/i).length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText(/helloao\.org/i).length).toBeGreaterThan(0);

    // Troca para ES (helloao:spa_r09)
    const spanishSection = within(dialog).getByRole('region', { name: 'Español' });
    fireEvent.click(
      within(spanishSection).getByRole('button', { name: /Reina-Valera 1909.*helloao\.org/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Tradução atual: RV1909 · ES/i })).toBeInTheDocument();
    });
    expect(await screen.findByText(/JHN 15:1 \(helloao:spa_r09\)/i)).toBeInTheDocument();
    const saved = JSON.parse(window.localStorage.getItem(LAST_READING_KEY) ?? '{}');
    expect(saved.translationId).toBe('helloao:spa_r09');
    expect(saved.bookId).toBe('JHN');
    expect(saved.chapter).toBe(15);

    // Troca para EN (bible-api:web)
    fireEvent.click(screen.getByRole('button', { name: /Tradução atual/i }));
    const dialogEn = screen.getByRole('dialog', { name: /Escolher Bíblia/i });
    const englishSection = within(dialogEn).getByRole('region', { name: 'English' });
    fireEvent.click(
      within(englishSection).getByRole('button', { name: /World English Bible.*Bible-API\.com/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Tradução atual: WEB · EN/i })).toBeInTheDocument();
    });
    expect(await screen.findByText(/JHN 15:1 \(bible-api:web\)/i)).toBeInTheDocument();
  });

  it('aborta requisição anterior em trocas rápidas consecutivas e exibe apenas a resposta mais recente', async () => {
    const initial: ReadingTarget = {
      translationId: 'bible-api:blivre',
      bookId: 'JHN',
      chapter: 1,
    };

    const signals: AbortSignal[] = [];
    let resolveFirst!: (passage: Passage) => void;
    let resolveSecond!: (passage: Passage) => void;

    const loadChapter = vi.fn().mockImplementation((target: ReadingTarget, signal?: AbortSignal) => {
      if (signal) {
        signals.push(signal);
      }
      if (target.translationId === 'bible-api:blivre' && target.bookId === 'JHN') {
        return Promise.resolve(makePassage(target.translationId, target.bookId, target.chapter));
      }
      if (target.translationId === 'bible-api:arc1911') {
        return new Promise<Passage>((resolve) => {
          resolveFirst = resolve;
        });
      }
      return new Promise<Passage>((resolve) => {
        resolveSecond = resolve;
      });
    });

    const readerService: BibleReaderService = {
      getInitialTarget: () => initial,
      loadChapter,
    };

    render(<App readerService={readerService} catalogService={makeCatalogService()} />);
    expect(await screen.findByRole('heading', { name: 'João 1' })).toBeInTheDocument();

    // Primeira troca rápida: ARC 1911
    fireEvent.click(screen.getByRole('button', { name: /Tradução atual/i }));
    fireEvent.click(screen.getByRole('button', { name: /Almeida Revista e Corrigida 1911/i }));

    await waitFor(() => {
      expect(loadChapter).toHaveBeenCalledTimes(2);
    });
    const firstSwitchSignal = signals[1];
    expect(firstSwitchSignal.aborted).toBe(false);

    // Segunda troca rápida: WEB (deve abortar ARC 1911)
    fireEvent.click(screen.getByRole('button', { name: /Tradução atual/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /World English Bible.*Bible-API\.com/i }),
    );

    await waitFor(() => {
      expect(loadChapter).toHaveBeenCalledTimes(3);
    });
    expect(firstSwitchSignal.aborted).toBe(true);

    // Resposta atrasada da primeira troca chega depois — não deve sobrescrever
    resolveFirst(makePassage('bible-api:arc1911', 'JHN', 1));
    resolveSecond(makePassage('bible-api:web', 'JHN', 1));

    expect(await screen.findByText(/JHN 1:1 \(bible-api:web\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/bible-api:arc1911/i)).not.toBeInTheDocument();
  });

  it('busca sem acento, filtra AT, seleciona Salmos 23:4, rola com prefers-reduced-motion e destaca versículo', async () => {
    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;

    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'JHN',
        chapter: 1,
      }),
      loadChapter: vi.fn().mockImplementation(async (target: ReadingTarget) =>
        makePassage(target.translationId, target.bookId, target.chapter, 6),
      ),
    };

    try {
      render(<App readerService={readerService} catalogService={makeCatalogService()} />);
      expect(await screen.findByRole('heading', { name: 'João 1' })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Referência atual/i }));
      const dialog = screen.getByRole('dialog', { name: /Selecionar livro/i });

      // Busca sem resultado
      const searchInput = within(dialog).getByRole('searchbox', { name: /Buscar livro/i });
      fireEvent.change(searchInput, { target: { value: 'zzzzz' } });
      expect(within(dialog).getByText(/Nenhum livro encontrado/i)).toBeInTheDocument();

      // Filtra AT e busca "sal"
      fireEvent.click(within(dialog).getByRole('button', { name: 'AT' }));
      fireEvent.change(searchInput, { target: { value: 'sal' } });
      fireEvent.click(within(dialog).getByRole('button', { name: /Salmos/i }));

      // Escolhe capítulo 23 (ainda não carregado) -> não oferece grade fixa de versículos
      fireEvent.click(within(dialog).getByRole('button', { name: 'Capítulo 23' }));
      expect(within(dialog).queryByRole('button', { name: 'Versículo 4' })).not.toBeInTheDocument();
      expect(
        within(dialog).getByText(/Abra este capítulo primeiro para ver os versículos disponíveis/i),
      ).toBeInTheDocument();

      // Abre capítulo inteiro primeiro
      fireEvent.click(within(dialog).getByRole('button', { name: 'Abrir capítulo inteiro' }));

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
      expect(await screen.findByRole('heading', { name: 'Salmos 23' })).toBeInTheDocument();

      // Agora com Salmos 23 carregado (6 versículos), reabre e escolhe versículo 4
      fireEvent.click(screen.getByRole('button', { name: /Referência atual/i }));
      const loadedDialog = screen.getByRole('dialog', { name: /Selecionar livro/i });
      fireEvent.click(within(loadedDialog).getByRole('tab', { name: /3\. Versículo/i }));
      expect(within(loadedDialog).getByRole('button', { name: 'Versículo 6' })).toBeInTheDocument();
      expect(within(loadedDialog).queryByRole('button', { name: 'Versículo 7' })).not.toBeInTheDocument();
      fireEvent.click(within(loadedDialog).getByRole('button', { name: 'Versículo 4' }));

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });

      const verse4 = document.querySelector('[data-verse-number="4"]');
      expect(verse4).not.toBeNull();
      expect(verse4).toHaveAttribute('data-jumped', 'true');
      expect(scrollIntoViewMock).toHaveBeenCalledWith({
        behavior: 'auto',
        block: 'center',
      });
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it('mantém no máximo 1 overlay aberto por vez e fecha com Escape', async () => {
    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'JHN',
        chapter: 1,
      }),
      loadChapter: vi.fn().mockImplementation(async (target: ReadingTarget) =>
        makePassage(target.translationId, target.bookId, target.chapter),
      ),
    };

    render(<App readerService={readerService} catalogService={makeCatalogService()} />);
    expect(await screen.findByRole('heading', { name: 'João 1' })).toBeInTheDocument();

    // Abre Referência
    fireEvent.click(screen.getByRole('button', { name: /Referência atual/i }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: /Selecionar livro/i })).toBeInTheDocument();

    // Toca em Tradução -> fecha Referência e abre Tradução
    fireEvent.click(screen.getByRole('button', { name: /Tradução atual/i }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: /Escolher Bíblia/i })).toBeInTheDocument();

    // Escape fecha overlay
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ajusta referência AT para MAT 1 ao selecionar tradução nt-only e exibe aviso com "Trocar tradução"', async () => {
    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'GEN',
        chapter: 1,
      }),
      loadChapter: vi.fn().mockImplementation(async (target: ReadingTarget) =>
        makePassage(target.translationId, target.bookId, target.chapter),
      ),
    };

    render(<App readerService={readerService} catalogService={makeCatalogService()} />);
    expect(await screen.findByRole('heading', { name: 'Gênesis 1' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tradução atual/i }));
    fireEvent.click(screen.getByRole('button', { name: /Bíblia Livre para Todos \(NT\)/i }));

    expect(await screen.findByRole('heading', { name: 'Mateus 1' })).toBeInTheDocument();
    const statusBanner = screen.getByRole('status');
    expect(statusBanner).toHaveTextContent(/Mateus 1/i);

    fireEvent.click(within(statusBanner).getByRole('button', { name: 'Trocar tradução' }));
    expect(screen.getByRole('dialog', { name: /Escolher Bíblia/i })).toBeInTheDocument();
  });

  it('exibe botão "Trocar tradução" no estado de erro que abre o seletor de tradução', async () => {
    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'JHN',
        chapter: 1,
      }),
      loadChapter: vi.fn().mockRejectedValue(
        new AppError({
          code: 'NOT_FOUND',
          message: 'Este capítulo não está disponível nesta tradução.',
          retryable: false,
        }),
      ),
    };

    render(<App readerService={readerService} catalogService={makeCatalogService()} />);
    const alert = await screen.findByRole('alert');

    fireEvent.click(within(alert).getByRole('button', { name: 'Trocar tradução' }));
    expect(screen.getByRole('dialog', { name: /Escolher Bíblia/i })).toBeInTheDocument();
  });

  it('não recarrega o capítulo ativo quando loadCatalog resolve com nova referência de array', async () => {
    const loadChapter = vi
      .fn()
      .mockResolvedValue(makePassage('bible-api:blivre', 'JHN', 1));
    let resolveCatalog!: (list: readonly Translation[]) => void;
    const catalogPromise = new Promise<readonly Translation[]>((resolve) => {
      resolveCatalog = resolve;
    });

    const catalogService: BibleCatalogService = {
      getSeedTranslations: () => STATIC_TRANSLATIONS_SEED,
      loadCatalog: vi.fn().mockReturnValue(catalogPromise),
      getBooksForTranslation: vi.fn().mockResolvedValue(getBooksForScope('full')),
    };

    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'JHN',
        chapter: 1,
      }),
      loadChapter,
    };

    render(<App readerService={readerService} catalogService={catalogService} />);
    expect(await screen.findByRole('heading', { name: 'João 1' })).toBeInTheDocument();
    expect(loadChapter).toHaveBeenCalledTimes(1);

    resolveCatalog([...STATIC_TRANSLATIONS_SEED]);

    await waitFor(() => {
      expect(catalogService.loadCatalog).toHaveBeenCalledTimes(1);
    });
    expect(loadChapter).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: 'João 1' })).toBeInTheDocument();
  });

  it('exibe licença verificada, link seguro (sem aninhar <a> em <button>) e crédito apenas quando exigido', async () => {
    const customSeed: readonly Translation[] = [
      ...STATIC_TRANSLATIONS_SEED,
      {
        id: 'bible-api:unsafe',
        source: 'bible-api',
        rawId: 'unsafe',
        language: 'en',
        name: 'Unsafe Link Bible',
        shortName: 'UNSAFE',
        scope: 'full',
        bookCount: 66,
        license: 'CC BY 4.0',
        licenseUrl: 'javascript:alert(1)',
        requiresAttribution: true,
        attribution: '',
      },
    ];

    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:bes',
        bookId: 'JHN',
        chapter: 15,
      }),
      loadChapter: vi.fn().mockImplementation(async (target: ReadingTarget) =>
        makePassage(target.translationId, target.bookId, target.chapter),
      ),
    };

    render(
      <App
        readerService={readerService}
        catalogService={makeCatalogService(customSeed)}
        enableLegacyTranslations
      />,
    );

    // ChapterView exibe crédito obrigatório para tradução CC BY (bible-api:bes)
    expect(await screen.findByRole('heading', { name: 'João 15' })).toBeInTheDocument();
    const attributionBlock = screen.getByTestId('chapter-attribution');
    expect(attributionBlock).toHaveTextContent('© 2018 AudioBiblia.org / Irma Flores');
    const chapterLicenseLink = within(attributionBlock).getByRole('link', { name: 'CC BY 4.0' });
    expect(chapterLicenseLink).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/');
    expect(chapterLicenseLink).toHaveAttribute('target', '_blank');
    expect(chapterLicenseLink).toHaveAttribute('rel', 'noopener noreferrer');

    // Abre TranslationSheet e verifica link seguro vs inseguro e ausência de <a> dentro de <button>
    fireEvent.click(screen.getByRole('button', { name: /Tradução atual/i }));
    const dialog = screen.getByRole('dialog', { name: /Escolher Bíblia/i });

    expect(dialog.querySelector('button a')).toBeNull();
    expect(within(dialog).getByText('Unsafe Link Bible (CC BY 4.0)')).toBeInTheDocument();
    expect(dialog.querySelector('a[href^="javascript:"]')).toBeNull();

    // Troca para tradução Domínio público (bible-api:web): não deve exibir bloco de crédito
    const englishSection = within(dialog).getByRole('region', { name: 'English' });
    fireEvent.click(
      within(englishSection).getByRole('button', { name: /World English Bible.*Bible-API\.com/i }),
    );
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Tradução atual: WEB · EN/i })).toBeInTheDocument();
    });
    expect(screen.queryByTestId('chapter-attribution')).not.toBeInTheDocument();
  });

  it('exibe exatamente os versículos reais em capítulos com mais de 50 versículos (ex.: Salmos 119)', async () => {
    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'PSA',
        chapter: 119,
      }),
      loadChapter: vi.fn().mockResolvedValue(makePassage('bible-api:blivre', 'PSA', 119, 176)),
    };

    render(<App readerService={readerService} catalogService={makeCatalogService()} />);
    expect(await screen.findByRole('heading', { name: 'Salmos 119' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Referência atual/i }));
    const dialog = screen.getByRole('dialog', { name: /Selecionar livro/i });
    fireEvent.click(within(dialog).getByRole('tab', { name: /3\. Versículo/i }));

    expect(within(dialog).getByRole('button', { name: 'Versículo 1' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Versículo 176' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Versículo 177' })).not.toBeInTheDocument();
  });

  it('exibe aviso não bloqueante quando versículo solicitado não existe no capítulo carregado', async () => {
    const referenceSheetModule = await import('../ReferenceSheet');
    const originalReferenceSheet = referenceSheetModule.ReferenceSheet;
    const spy = vi
      .spyOn(referenceSheetModule, 'ReferenceSheet')
      .mockImplementation((props) => (
        <div role="dialog" aria-label="Selecionar livro, capítulo e versículo">
          <button
            type="button"
            onClick={() => props.onSelect({ bookId: 'JHN', chapter: 1, verse: 99 })}
          >
            Saltar para versículo 99
          </button>
        </div>
      ));

    try {
      const readerService: BibleReaderService = {
        getInitialTarget: () => ({
          translationId: 'bible-api:blivre',
          bookId: 'JHN',
          chapter: 1,
        }),
        loadChapter: vi.fn().mockResolvedValue(makePassage('bible-api:blivre', 'JHN', 1, 6)),
      };

      render(<App readerService={readerService} catalogService={makeCatalogService()} />);
      expect(await screen.findByRole('heading', { name: 'João 1' })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Referência atual/i }));
      fireEvent.click(screen.getByRole('button', { name: 'Saltar para versículo 99' }));

      const statusBanner = await screen.findByRole('status');
      expect(statusBanner).toHaveTextContent(
        'O versículo 99 não está disponível neste capítulo desta tradução.',
      );
      expect(screen.getByRole('heading', { name: 'João 1' })).toBeInTheDocument();
      expect(document.querySelector('[data-jumped="true"]')).toBeNull();
      expect(within(statusBanner).getByRole('button', { name: 'Trocar tradução' })).toBeInTheDocument();
    } finally {
      spy.mockImplementation(originalReferenceSheet);
      spy.mockRestore();
    }
  });

  it('exibe ChapterErrorState quando getBooks falha na troca de tradução', async () => {
    const getBooksForTranslation = vi
      .fn()
      .mockResolvedValueOnce(getBooksForScope('full'))
      .mockRejectedValueOnce(
        new AppError({
          code: 'UNAVAILABLE',
          message: 'Não foi possível carregar os livros desta tradução. Tente novamente.',
          retryable: true,
        }),
      )
      .mockResolvedValueOnce(getBooksForScope('full'));

    const catalogService: BibleCatalogService = {
      getSeedTranslations: () => STATIC_TRANSLATIONS_SEED,
      loadCatalog: vi.fn().mockResolvedValue(STATIC_TRANSLATIONS_SEED),
      getBooksForTranslation,
    };

    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'JHN',
        chapter: 1,
      }),
      loadChapter: vi.fn().mockImplementation(async (target: ReadingTarget) =>
        makePassage(target.translationId, target.bookId, target.chapter),
      ),
    };

    render(<App readerService={readerService} catalogService={catalogService} />);
    expect(await screen.findByRole('heading', { name: 'João 1' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tradução atual/i }));
    fireEvent.click(screen.getByRole('button', { name: /Almeida Revista e Corrigida 1911/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Não foi possível carregar os livros/i);

    fireEvent.click(within(alert).getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByRole('button', { name: /Tradução atual: ARC 1911 · PT/i })).toBeInTheDocument();
    expect(getBooksForTranslation).toHaveBeenCalledTimes(3);
  });

  it('exibe ChapterErrorState quando getBooks falha e permite tentar novamente ou trocar tradução', async () => {
    const getBooksForTranslation = vi
      .fn()
      .mockRejectedValueOnce(
        new AppError({
          code: 'UNAVAILABLE',
          message: 'Não foi possível carregar os livros desta tradução. Tente novamente.',
          retryable: true,
        }),
      )
      .mockResolvedValue(getBooksForScope('full'));

    const catalogService: BibleCatalogService = {
      getSeedTranslations: () => STATIC_TRANSLATIONS_SEED,
      loadCatalog: vi.fn().mockResolvedValue(STATIC_TRANSLATIONS_SEED),
      getBooksForTranslation,
    };

    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'JHN',
        chapter: 1,
      }),
      loadChapter: vi.fn().mockResolvedValue(makePassage('bible-api:blivre', 'JHN', 1)),
    };

    render(<App readerService={readerService} catalogService={catalogService} />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Não foi possível carregar os livros/i);

    fireEvent.click(within(alert).getByRole('button', { name: 'Trocar tradução' }));
    expect(screen.getByRole('dialog', { name: /Escolher Bíblia/i })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    fireEvent.click(within(alert).getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByRole('heading', { name: 'João 1' })).toBeInTheDocument();
    expect(getBooksForTranslation).toHaveBeenCalledTimes(2);
  });

  it('exibe badge "Catálogo parcial" no TranslationSheet para traduções com scope partial', async () => {
    const partialSeed: readonly Translation[] = [
      ...STATIC_TRANSLATIONS_SEED,
      {
        id: 'helloao:eng_partial40',
        source: 'helloao',
        rawId: 'eng_partial40',
        language: 'en',
        name: 'Partial 40 Books Bible',
        shortName: 'P40',
        scope: 'partial',
        bookCount: 40,
        license: 'Domínio público',
        requiresAttribution: false,
      },
    ];

    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'JHN',
        chapter: 1,
      }),
      loadChapter: vi.fn().mockResolvedValue(makePassage('bible-api:blivre', 'JHN', 1)),
    };

    render(<App readerService={readerService} catalogService={makeCatalogService(partialSeed)} />);
    expect(await screen.findByRole('heading', { name: 'João 1' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tradução atual/i }));
    const dialog = screen.getByRole('dialog', { name: /Escolher Bíblia/i });
    expect(within(dialog).getByText('Catálogo parcial')).toBeInTheDocument();
  });

  it('exibe aviso de versículo ausente mesmo quando onOpenTranslations não é fornecido', async () => {
    const { BibleReaderPage } = await import('../BibleReaderPage');
    const referenceSheetModule = await import('../ReferenceSheet');
    const originalReferenceSheet = referenceSheetModule.ReferenceSheet;
    const spy = vi
      .spyOn(referenceSheetModule, 'ReferenceSheet')
      .mockImplementation((props) => (
        <div role="dialog" aria-label="Selecionar livro, capítulo e versículo">
          <button
            type="button"
            onClick={() => props.onSelect({ bookId: 'JHN', chapter: 1, verse: 99 })}
          >
            Saltar para versículo 99
          </button>
        </div>
      ));

    try {
      const readerService: BibleReaderService = {
        getInitialTarget: () => ({
          translationId: 'bible-api:blivre',
          bookId: 'JHN',
          chapter: 1,
        }),
        loadChapter: vi.fn().mockResolvedValue(makePassage('bible-api:blivre', 'JHN', 1, 6)),
      };

      render(<BibleReaderPage service={readerService} activeOverlay="reference" />);
      fireEvent.click(await screen.findByRole('button', { name: 'Saltar para versículo 99' }));

      const statusBanner = await screen.findByRole('status');
      expect(statusBanner).toHaveTextContent(
        'O versículo 99 não está disponível neste capítulo desta tradução.',
      );
      expect(within(statusBanner).queryByRole('button', { name: 'Trocar tradução' })).not.toBeInTheDocument();
    } finally {
      spy.mockImplementation(originalReferenceSheet);
      spy.mockRestore();
    }
  });

  it('exibe ChapterErrorState sem lançar erro ao selecionar tradução partial sem catalogService', async () => {
    const { BibleReaderPage } = await import('../BibleReaderPage');
    const translationSheetModule = await import('../TranslationSheet');
    const originalTranslationSheet = translationSheetModule.TranslationSheet;
    const spy = vi
      .spyOn(translationSheetModule, 'TranslationSheet')
      .mockImplementation((props) => (
        <div role="dialog" aria-label="Escolher Bíblia ou tradução">
          <button
            type="button"
            onClick={() =>
              props.onSelect({
                id: 'helloao:eng_partial40',
                source: 'helloao',
                rawId: 'eng_partial40',
                language: 'en',
                name: 'Partial 40 Books Bible',
                shortName: 'P40',
                scope: 'partial',
                bookCount: 40,
                license: 'Domínio público',
                requiresAttribution: false,
              })
            }
          >
            Escolher parcial
          </button>
        </div>
      ));

    try {
      const readerService: BibleReaderService = {
        getInitialTarget: () => ({
          translationId: 'bible-api:blivre',
          bookId: 'JHN',
          chapter: 1,
        }),
        loadChapter: vi.fn().mockResolvedValue(makePassage('bible-api:blivre', 'JHN', 1, 6)),
      };

      render(<BibleReaderPage service={readerService} activeOverlay="translation" />);
      expect(await screen.findByRole('heading', { name: 'João 1' })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Escolher parcial' }));
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(/Não foi possível carregar os livros/i);
    } finally {
      spy.mockImplementation(originalTranslationSheet);
      spy.mockRestore();
    }
  });

  it('não chama loadChapter novamente enquanto booksError estiver ativo', async () => {
    const loadChapter = vi.fn().mockResolvedValue(makePassage('bible-api:blivre', 'JHN', 1));
    const catalogService: BibleCatalogService = {
      getSeedTranslations: () => STATIC_TRANSLATIONS_SEED,
      loadCatalog: vi.fn().mockResolvedValue(STATIC_TRANSLATIONS_SEED),
      getBooksForTranslation: vi
        .fn()
        .mockResolvedValueOnce(getBooksForScope('full'))
        .mockRejectedValueOnce(
          new AppError({
            code: 'UNAVAILABLE',
            message: 'Não foi possível carregar os livros desta tradução. Tente novamente.',
            retryable: true,
          }),
        ),
    };

    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'JHN',
        chapter: 1,
      }),
      loadChapter,
    };

    render(<App readerService={readerService} catalogService={catalogService} />);
    expect(await screen.findByRole('heading', { name: 'João 1' })).toBeInTheDocument();
    expect(loadChapter).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Tradução atual/i }));
    fireEvent.click(screen.getByRole('button', { name: /Almeida Revista e Corrigida 1911/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Não foi possível carregar os livros/i);
    expect(loadChapter).toHaveBeenCalledTimes(1);
  });

  it('exibe setas de avançar e voltar no cabeçalho e rodapé, transita entre livros preservando a tradução e rola para o topo (REQ-01 a REQ-07)', async () => {
    const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const loadChapter = vi.fn().mockImplementation(async (target: ReadingTarget) => {
      return makePassage(target.translationId, target.bookId, target.chapter);
    });

    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'GEN',
        chapter: 50,
      }),
      loadChapter,
    };

    try {
      render(<App readerService={readerService} catalogService={makeCatalogService()} />);
      expect(await screen.findByRole('heading', { name: 'Gênesis 50' })).toBeInTheDocument();

      // REQ-01: setas presentes no cabeçalho e no rodapé
      const headerNav = screen.getByRole('navigation', {
        name: /Navegação entre capítulos no cabeçalho/i,
      });
      const footerNav = screen.getByRole('navigation', {
        name: /Navegação entre capítulos no rodapé/i,
      });
      expect(within(headerNav).getByRole('button', { name: 'Capítulo anterior' })).toBeEnabled();
      expect(within(headerNav).getByRole('button', { name: 'Próximo capítulo' })).toBeEnabled();
      expect(within(footerNav).getByRole('button', { name: 'Capítulo anterior' })).toBeEnabled();
      expect(within(footerNav).getByRole('button', { name: 'Próximo capítulo' })).toBeEnabled();

      // REQ-03 & REQ-07: avançar pelo rodapé em Gênesis 50 abre Êxodo 1 na mesma tradução e rola para o topo
      fireEvent.click(within(footerNav).getByRole('button', { name: 'Próximo capítulo' }));
      expect(await screen.findByRole('heading', { name: 'Êxodo 1' })).toBeInTheDocument();
      expect(loadChapter).toHaveBeenLastCalledWith(
        { translationId: 'bible-api:blivre', bookId: 'EXO', chapter: 1 },
        expect.any(AbortSignal),
      );
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });

      // REQ-05: voltar pelo cabeçalho em Êxodo 1 retorna a Gênesis 50 na mesma tradução
      scrollToSpy.mockClear();
      const updatedHeaderNav = screen.getByRole('navigation', {
        name: /Navegação entre capítulos no cabeçalho/i,
      });
      fireEvent.click(within(updatedHeaderNav).getByRole('button', { name: 'Capítulo anterior' }));
      expect(await screen.findByRole('heading', { name: 'Gênesis 50' })).toBeInTheDocument();
      expect(loadChapter).toHaveBeenLastCalledWith(
        { translationId: 'bible-api:blivre', bookId: 'GEN', chapter: 50 },
        expect.any(AbortSignal),
      );
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
    } finally {
      scrollToSpy.mockRestore();
    }
  });

  it('desabilita a seta correspondente nos extremos do cânon: Gênesis 1 e Apocalipse 22 (REQ-06)', async () => {
    const loadChapter = vi.fn().mockImplementation(async (target: ReadingTarget) => {
      return makePassage(target.translationId, target.bookId, target.chapter);
    });

    const firstChapterService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'GEN',
        chapter: 1,
      }),
      loadChapter,
    };

    const { unmount } = render(
      <App readerService={firstChapterService} catalogService={makeCatalogService()} />,
    );
    expect(await screen.findByRole('heading', { name: 'Gênesis 1' })).toBeInTheDocument();

    for (const prevBtn of screen.getAllByRole('button', { name: 'Capítulo anterior' })) {
      expect(prevBtn).toBeDisabled();
    }
    for (const nextBtn of screen.getAllByRole('button', { name: 'Próximo capítulo' })) {
      expect(nextBtn).toBeEnabled();
    }

    unmount();

    const lastChapterService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'REV',
        chapter: 22,
      }),
      loadChapter,
    };

    render(<App readerService={lastChapterService} catalogService={makeCatalogService()} />);
    expect(await screen.findByRole('heading', { name: 'Apocalipse 22' })).toBeInTheDocument();

    for (const prevBtn of screen.getAllByRole('button', { name: 'Capítulo anterior' })) {
      expect(prevBtn).toBeEnabled();
    }
    for (const nextBtn of screen.getAllByRole('button', { name: 'Próximo capítulo' })) {
      expect(nextBtn).toBeDisabled();
    }
  });

  it('exibe local-pd:matos-soares em PT, restringe ReferenceSheet aos 7 deuterocanônicos, ajusta JHN 1 -> TOB 1 sem flash de erro e mostra atribuição (E05-REQ-13, E05-REQ-14, E05-REQ-15)', async () => {
    const deuteroBooks = LOCAL_PD_DEUTERO_BOOK_IDS.map((id) => getBookById(id)!);
    const matosSoaresTranslation: Translation = {
      id: MATOS_SOARES_TRANSLATION_ID,
      source: 'local-pd',
      rawId: MATOS_SOARES_RAW_ID,
      language: 'pt',
      name: MATOS_SOARES_TRANSLATION_NAME,
      shortName: 'Matos Soares (PD)',
      scope: 'partial',
      bookCount: 7,
      license: MATOS_SOARES_LICENSE,
      licenseUrl: MATOS_SOARES_LICENSE_URL,
      requiresAttribution: false,
      attribution: MATOS_SOARES_ATTRIBUTION,
    };
    const fullCatalog = [...STATIC_TRANSLATIONS_SEED, matosSoaresTranslation];

    const catalogService: BibleCatalogService = {
      getSeedTranslations: () => STATIC_TRANSLATIONS_SEED,
      loadCatalog: vi.fn().mockResolvedValue(fullCatalog),
      getBooksForTranslation: vi.fn().mockImplementation(async (translationId: TranslationId) => {
        if (translationId === MATOS_SOARES_TRANSLATION_ID) {
          return deuteroBooks;
        }
        return getBooksForScope('full');
      }),
    };

    const loadChapter = vi.fn().mockImplementation(async (target: ReadingTarget) => {
      if (target.translationId === MATOS_SOARES_TRANSLATION_ID && target.bookId === 'JHN') {
        throw new AppError({
          code: 'NOT_FOUND',
          message: 'Livro não faz parte do acervo deuterocanônico local.',
          retryable: false,
        });
      }
      const passage = makePassage(target.translationId, target.bookId, target.chapter);
      if (target.translationId === MATOS_SOARES_TRANSLATION_ID) {
        return {
          ...passage,
          translationName: MATOS_SOARES_TRANSLATION_NAME,
          attribution: MATOS_SOARES_ATTRIBUTION,
        };
      }
      return passage;
    });

    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'JHN',
        chapter: 1,
      }),
      loadChapter,
    };

    const { unmount } = render(
      <App readerService={readerService} catalogService={catalogService} />,
    );
    expect(await screen.findByRole('heading', { name: 'João 1' })).toBeInTheDocument();

    // Abre TranslationSheet e confirma ordem em PT, badge, CC0 1.0 e atribuição
    fireEvent.click(screen.getByRole('button', { name: /Tradução atual/i }));
    const dialog = screen.getByRole('dialog', { name: /Escolher Bíblia/i });
    const ptSection = within(dialog).getByRole('region', { name: 'Português' });
    const ptButtons = within(ptSection).getAllByRole('button');
    expect(ptButtons[ptButtons.length - 1]).toHaveTextContent(MATOS_SOARES_TRANSLATION_NAME);
    expect(ptButtons[ptButtons.length - 1]).toHaveTextContent('Domínio público local');
    expect(within(ptSection).getByText(MATOS_SOARES_ATTRIBUTION)).toBeInTheDocument();
    expect(within(ptSection).getByRole('link', { name: 'CC0 1.0' })).toHaveAttribute(
      'href',
      MATOS_SOARES_LICENSE_URL,
    );

    // Seleciona Pe. Matos Soares estando em JHN 1 -> ajusta para TOB 1 sem flash de NOT_FOUND
    fireEvent.click(ptButtons[ptButtons.length - 1]);
    expect(await screen.findByRole('heading', { name: 'Tobias 1' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Tobias 1/i);
    expect(screen.getByTestId('chapter-attribution')).toHaveTextContent(MATOS_SOARES_ATTRIBUTION);
    expect(window.localStorage.getItem(`${STORAGE_NAMESPACE}${ACTIVE_TRANSLATION_KEY}`)).toBe(
      JSON.stringify(MATOS_SOARES_TRANSLATION_ID),
    );
    expect(loadChapter).not.toHaveBeenCalledWith(
      expect.objectContaining({ translationId: MATOS_SOARES_TRANSLATION_ID, bookId: 'JHN' }),
      expect.anything(),
    );

    // ReferenceSheet exibe exclusivamente os 7 livros deuterocanônicos
    fireEvent.click(screen.getByRole('button', { name: /Referência atual/i }));
    const refDialog = screen.getByRole('dialog', { name: /Selecionar livro/i });
    const bookNames = deuteroBooks.map((book) => book.name);
    for (const name of bookNames) {
      expect(within(refDialog).getByRole('button', { name: new RegExp(`^${name}`) })).toBeInTheDocument();
    }
    expect(within(refDialog).queryByRole('button', { name: /^Gênesis/ })).not.toBeInTheDocument();
    expect(within(refDialog).queryByRole('button', { name: /^João/ })).not.toBeInTheDocument();
    unmount();

    // Remontagem (simulando reload ou vinda da Liturgia) com local-pd:matos-soares salvo e JHN 1 inicial
    loadChapter.mockClear();
    const { formatHeaderTranslation } = await import('../BibleReaderPage');
    expect(
      formatHeaderTranslation({
        translationId: MATOS_SOARES_TRANSLATION_ID,
        bookId: 'TOB',
        chapter: 1,
      }),
    ).toBe('Matos Soares (PD) · PT');

    let resolveCatalog!: (list: readonly Translation[]) => void;
    let resolveDeuteroBooks!: (books: ReturnType<typeof getBookById>[]) => void;
    const deferredCatalogService: BibleCatalogService = {
      getSeedTranslations: () => STATIC_TRANSLATIONS_SEED,
      loadCatalog: vi.fn().mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveCatalog = resolve;
          }),
      ),
      getBooksForTranslation: vi.fn().mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveDeuteroBooks = resolve;
          }),
      ),
    };

    render(
      <App
        readerService={{
          getInitialTarget: () => ({
            translationId: MATOS_SOARES_TRANSLATION_ID,
            bookId: 'JHN',
            chapter: 1,
          }),
          loadChapter,
        }}
        catalogService={deferredCatalogService}
      />,
    );

    // Enquanto getBooksForTranslation não resolve, loadChapter NÃO dispara (evita flash NOT_FOUND)
    expect(loadChapter).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    resolveDeuteroBooks(deuteroBooks);
    expect(await screen.findByRole('heading', { name: 'Tobias 1' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // Antes de loadCatalog() resolver (translation === null), rodapé exibe 'CC0 1.0' e não 'Licenciada via API.Bible'
    const coldFooter = screen.getByTestId('chapter-attribution');
    expect(coldFooter).toHaveTextContent('CC0 1.0');
    expect(coldFooter).not.toHaveTextContent('Licenciada via API.Bible');
    resolveCatalog(fullCatalog);
    expect(loadChapter).not.toHaveBeenCalledWith(
      expect.objectContaining({ translationId: MATOS_SOARES_TRANSLATION_ID, bookId: 'JHN' }),
      expect.anything(),
    );
  });
});
