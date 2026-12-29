import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../app/App';
import { createLocalStorageAdapter } from '../../../adapters/local-storage/local-storage-adapter';
import {
  MATOS_SOARES_ATTRIBUTION,
  MATOS_SOARES_TRANSLATION_ID,
  MATOS_SOARES_TRANSLATION_NAME,
} from '../../../adapters/pd-local/local-pd-bible-provider';
import { getBooksForScope } from '../../../domain/bible/books';
import { API_BIBLE_LICENSE_LABEL, API_BIBLE_NTLH_TRANSLATION_ID } from '../../../domain/bible/helpers';
import type { Passage, Translation, TranslationId } from '../../../domain/bible/types';
import type { LiturgicalDay } from '../../../domain/liturgy/types';
import { AppError } from '../../../domain/shared/app-error';
import { ACTIVE_TRANSLATION_KEY, NTLH_PROMOTED_KEY } from '../../../domain/shared/storage-port';
import { getLocalDateIso } from '../../../domain/shared/local-date';
import {
  STATIC_TRANSLATIONS_SEED,
  type BibleCatalogService,
} from '../../bible/bible-catalog-service';
import type { BibleReaderService, ReadingTarget } from '../../bible/bible-reader-service';
import { LiturgyPage } from '../LiturgyPage';
import type { LiturgyService } from '../liturgy-service';

function makeWeekdayDay(date: string): LiturgicalDay {
  return {
    date,
    title: 'Quarta-feira da 4ª semana do Advento',
    season: 'advent',
    color: 'purple',
    readings: [
      {
        slot: 'first-reading',
        label: '1ª Leitura',
        referenceLabel: 'Ml 3,1-4.23-24',
        usedFallbackPd: false,
        passage: {
          translationId: 'bible-api:blivre',
          translationName: 'Bíblia Livre',
          language: 'pt',
          bookId: 'MAL',
          bookName: 'Malaquias',
          chapter: 3,
          scope: { kind: 'verses', numbers: [1, 2] },
          referenceLabel: 'Ml 3,1-4.23-24',
          verses: [
            { number: 1, text: 'Eis que eu envio o meu mensageiro.' },
            { number: 2, text: 'Mas quem suportará o dia da sua vinda?' },
          ],
        },
      },
      {
        slot: 'psalm',
        label: 'Salmo',
        referenceLabel: 'Sl 24(25),4-5.8-10.14',
        psalmResponse: 'Levantai a cabeça e erguei os olhos!',
        usedFallbackPd: false,
        passage: {
          translationId: 'bible-api:blivre',
          translationName: 'Bíblia Livre',
          language: 'pt',
          bookId: 'PSA',
          bookName: 'Salmos',
          chapter: 25,
          scope: { kind: 'verses', numbers: [4, 5] },
          referenceLabel: 'Sl 24(25),4-5.8-10.14',
          verses: [
            { number: 4, text: 'Mostra-me, Senhor, os teus caminhos.' },
            { number: 5, text: 'Guia-me na tua verdade e ensina-me.' },
          ],
        },
      },
      {
        slot: 'gospel',
        label: 'Evangelho',
        referenceLabel: 'Lc 1,57-66',
        usedFallbackPd: false,
        passage: {
          translationId: 'bible-api:blivre',
          translationName: 'Bíblia Livre',
          language: 'pt',
          bookId: 'LUK',
          bookName: 'Lucas',
          chapter: 1,
          scope: { kind: 'verses', numbers: [57, 58] },
          referenceLabel: 'Lc 1,57-66',
          verses: [
            { number: 57, text: 'Completou-se o tempo de Isabel dar à luz.' },
            { number: 58, text: 'Seus vizinhos e parentes ouviram falar disso.' },
          ],
        },
      },
    ],
  };
}

function makeSundayDay(date: string): LiturgicalDay {
  return {
    date,
    title: '4º Domingo do Advento',
    season: 'advent',
    color: 'purple',
    readings: [
      {
        slot: 'first-reading',
        label: '1ª Leitura',
        referenceLabel: 'Sb 12,13.16-19',
        usedFallbackPd: true,
        attribution: MATOS_SOARES_ATTRIBUTION,
        passage: {
          translationId: MATOS_SOARES_TRANSLATION_ID,
          translationName: MATOS_SOARES_TRANSLATION_NAME,
          language: 'pt',
          bookId: 'WIS',
          bookName: 'Sabedoria',
          chapter: 12,
          scope: { kind: 'verses', numbers: [13, 16] },
          referenceLabel: 'Sb 12,13.16-19',
          verses: [
            { number: 13, text: 'Não há outro Deus além de ti.' },
            { number: 16, text: 'A tua força é o princípio da justiça.' },
          ],
        },
      },
      {
        slot: 'psalm',
        label: 'Salmo',
        referenceLabel: 'Sl 23(24),1-6',
        usedFallbackPd: false,
        passage: {
          translationId: 'bible-api:blivre',
          translationName: 'Bíblia Livre',
          language: 'pt',
          bookId: 'PSA',
          bookName: 'Salmos',
          chapter: 24,
          scope: { kind: 'verses', numbers: [1, 2] },
          referenceLabel: 'Sl 23(24),1-6',
          verses: [{ number: 1, text: 'Do Senhor é a terra e tudo o que nela há.' }],
        },
      },
      {
        slot: 'second-reading',
        label: '2ª Leitura',
        referenceLabel: 'Rm 1,1-7',
        usedFallbackPd: false,
        passage: {
          translationId: 'bible-api:blivre',
          translationName: 'Bíblia Livre',
          language: 'pt',
          bookId: 'ROM',
          bookName: 'Romanos',
          chapter: 1,
          scope: { kind: 'verses', numbers: [1, 2] },
          referenceLabel: 'Rm 1,1-7',
          verses: [{ number: 1, text: 'Paulo, servo de Jesus Cristo.' }],
        },
      },
      {
        slot: 'gospel',
        label: 'Evangelho',
        referenceLabel: 'Mt 1,18-24',
        usedFallbackPd: false,
        passage: {
          translationId: 'bible-api:blivre',
          translationName: 'Bíblia Livre',
          language: 'pt',
          bookId: 'MAT',
          bookName: 'Mateus',
          chapter: 1,
          scope: { kind: 'verses', numbers: [18, 19] },
          referenceLabel: 'Mt 1,18-24',
          verses: [{ number: 18, text: 'O nascimento de Jesus Cristo foi assim.' }],
        },
      },
    ],
  };
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('LiturgyPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('displays formatted pt-BR date, liturgical title, season, color indicator and writes nothing to localStorage (E03-REQ-01, INV-4)', async () => {
    const today = getLocalDateIso();
    const service: LiturgyService = {
      loadDay: vi.fn().mockResolvedValue(makeWeekdayDay('2026-12-23')),
    };

    render(<LiturgyPage service={service} initialDate="2026-12-23" />);

    expect(screen.getByRole('status', { name: 'Carregando liturgia' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Quarta-feira da 4ª semana do Advento')).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /Quarta-feira, 23 de dezembro/i,
    );
    expect(screen.getByText('Tempo do Advento')).toBeInTheDocument();
    expect(screen.getByLabelText('Cor litúrgica: roxo')).toBeInTheDocument();
    expect(screen.getByText('R. Levantai a cabeça e erguei os olhos!')).toBeInTheDocument();
    if (today === '2026-12-23') {
      expect(screen.queryByRole('button', { name: 'Hoje' })).not.toBeInTheDocument();
    } else {
      expect(screen.getByRole('button', { name: 'Hoje' })).toBeInTheDocument();
    }
    expect(window.localStorage.length).toBe(0);
  });

  it('renders weekday (3 tabs) and Sunday (4 tabs) and synchronizes tabs with scroll-snap carousel respecting reduced motion (E03-REQ-05)', async () => {
    const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const sundayDay = makeSundayDay('2026-12-20');
    const service: LiturgyService = {
      loadDay: vi.fn().mockResolvedValue(sundayDay),
    };

    render(<LiturgyPage service={service} initialDate="2026-12-20" />);

    await waitFor(() => {
      expect(screen.getAllByRole('tab')).toHaveLength(4);
    });

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      '1ª Leitura',
      'Salmo',
      '2ª Leitura',
      'Evangelho',
    ]);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');

    const carousel = screen.getByTestId('liturgy-carousel');
    Object.defineProperty(carousel, 'clientWidth', { value: 350, configurable: true });
    const scrollToMock = vi.fn();
    carousel.scrollTo = scrollToMock;

    fireEvent.click(tabs[2]);
    expect(tabs[2]).toHaveAttribute('aria-selected', 'true');
    expect(scrollToMock).toHaveBeenCalledWith({ left: 700, behavior: 'auto' });

    Object.defineProperty(carousel, 'scrollLeft', { value: 1050, configurable: true });
    fireEvent.scroll(carousel);
    expect(tabs[3]).toHaveAttribute('aria-selected', 'true');

    matchMediaSpy.mockRestore();
  });

  it('navigates between dates, shows "Hoje" button, returns in 1 tap, and resets to 1ª Leitura (E03-REQ-06)', async () => {
    const today = getLocalDateIso();
    const loadDay = vi.fn().mockImplementation(async (date: string) => {
      if (date === '2026-12-20') {
        return makeSundayDay(date);
      }
      return makeWeekdayDay(date);
    });

    render(<LiturgyPage service={{ loadDay }} initialDate={today} />);

    await waitFor(() => {
      expect(screen.getAllByRole('tab')).toHaveLength(3);
    });

    expect(screen.queryByRole('button', { name: 'Hoje' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Evangelho' }));
    expect(screen.getByRole('tab', { name: 'Evangelho' })).toHaveAttribute('aria-selected', 'true');

    const dateInput = screen.getByLabelText('Escolher data');
    fireEvent.change(dateInput, { target: { value: '2026-12-20' } });

    await waitFor(() => {
      expect(loadDay).toHaveBeenCalledWith(
        '2026-12-20',
        'bible-api:blivre',
        expect.objectContaining({ language: 'pt' }),
      );
      expect(screen.getAllByRole('tab')).toHaveLength(4);
    });

    expect(screen.getByRole('tab', { name: '1ª Leitura' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Hoje' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }));
    await waitFor(() => {
      expect(loadDay).toHaveBeenLastCalledWith(
        today,
        'bible-api:blivre',
        expect.objectContaining({ language: 'pt' }),
      );
    });
    expect(screen.queryByRole('button', { name: 'Hoje' })).not.toBeInTheDocument();
  });

  it('shows CC0 Pe. Matos Soares attribution for fallback PD reading and invokes onExplainReading with exact Passage (E03-REQ-09, E05-REQ-02)', async () => {
    const sundayDay = makeSundayDay('2026-12-20');
    const onExplainReading = vi.fn();
    const service: LiturgyService = {
      loadDay: vi.fn().mockResolvedValue(sundayDay),
    };

    const { rerender } = render(
      <LiturgyPage
        service={service}
        initialDate="2026-12-20"
        onExplainReading={onExplainReading}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(`Fonte aberta: ${MATOS_SOARES_ATTRIBUTION}`)).toBeInTheDocument();
    });
    expect(screen.queryByText(/CC-BY-4\.0/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Explicar leitura' }));
    expect(onExplainReading).toHaveBeenCalledTimes(1);
    expect(onExplainReading).toHaveBeenCalledWith(
      sundayDay.readings[0],
      sundayDay,
      'explanation',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Contexto histórico' }));
    expect(onExplainReading).toHaveBeenCalledTimes(2);
    expect(onExplainReading).toHaveBeenCalledWith(
      sundayDay.readings[0],
      sundayDay,
      'historical-context',
    );

    // Without onExplainReading callback: remains functional without throwing
    rerender(<LiturgyPage service={service} initialDate="2026-12-20" />);
    expect(() =>
      fireEvent.click(screen.getByRole('button', { name: 'Explicar leitura' })),
    ).not.toThrow();
  });

  it('aborts stale requests on rapid date change and recovers from error with "Tentar novamente" (E03-REQ-10)', async () => {
    const firstRequest = createDeferred<LiturgicalDay>();
    let firstSignal: AbortSignal | undefined;
    let callCount = 0;

    const loadDay = vi.fn().mockImplementation((date: string, _translation, opts) => {
      callCount += 1;
      if (callCount === 1) {
        firstSignal = opts?.signal;
        return firstRequest.promise;
      }
      if (callCount === 2) {
        return Promise.reject(
          new AppError({
            code: 'NETWORK',
            message: 'Network failed',
            retryable: true,
          }),
        );
      }
      return Promise.resolve(makeWeekdayDay(date));
    });

    render(<LiturgyPage service={{ loadDay }} initialDate="2026-12-23" />);
    expect(screen.getByRole('status', { name: 'Carregando liturgia' })).toBeInTheDocument();

    // Change date mid-request -> aborts first request and triggers failing second request
    fireEvent.click(screen.getByRole('button', { name: 'Próximo dia' }));
    expect(firstSignal?.aborted).toBe(true);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
    expect(screen.getByText('Não foi possível carregar a liturgia')).toBeInTheDocument();

    // Resolving the aborted stale request must not overwrite the current error state
    await act(async () => {
      firstRequest.resolve(makeSundayDay('2026-12-23'));
    });
    expect(screen.getByRole('alert')).toBeInTheDocument();

    // Date controls stay usable and Retry recovers
    expect(screen.getByRole('button', { name: 'Dia anterior' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Próximo dia' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitFor(() => {
      expect(screen.getByText('Quarta-feira da 4ª semana do Advento')).toBeInTheDocument();
    });
  });

  it('invokes onContextChange when reading tab or date changes, without firing on initial mount', async () => {
    const onContextChange = vi.fn();
    const service: LiturgyService = {
      loadDay: vi.fn().mockImplementation(async (date: string) => makeWeekdayDay(date)),
    };

    render(
      <LiturgyPage
        service={service}
        initialDate="2026-12-23"
        onContextChange={onContextChange}
      />,
    );

    await waitFor(() => {
      expect(screen.getAllByRole('tab')).toHaveLength(3);
    });
    expect(onContextChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('tab', { name: 'Evangelho' }));
    expect(onContextChange).toHaveBeenCalledTimes(1);

    onContextChange.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Próximo dia' }));
    await waitFor(() => {
      expect(service.loadDay).toHaveBeenCalledWith(
        '2026-12-24',
        'bible-api:blivre',
        expect.objectContaining({ language: 'pt' }),
      );
    });
    expect(onContextChange).toHaveBeenCalled();
  });

  it('displays SBB copyright attribution in footer for API.Bible licensed reading (E05-REQ-07)', async () => {
    const day = makeWeekdayDay('2026-12-23');
    const ntlhDay: LiturgicalDay = {
      ...day,
      readings: day.readings.map((reading) => ({
        ...reading,
        attribution: '© Sociedade Bíblica do Brasil',
        passage: {
          ...reading.passage,
          translationId: API_BIBLE_NTLH_TRANSLATION_ID,
          translationName: 'Nova Tradução na Linguagem de Hoje',
          attribution: '© Sociedade Bíblica do Brasil',
        },
      })),
    };

    const service: LiturgyService = {
      loadDay: vi.fn().mockResolvedValue(ntlhDay),
    };

    render(
      <LiturgyPage
        service={service}
        translationId={API_BIBLE_NTLH_TRANSLATION_ID}
        initialDate="2026-12-23"
      />,
    );

    const attributions = await screen.findAllByTestId('liturgy-attribution');
    expect(attributions.length).toBeGreaterThanOrEqual(1);
    expect(attributions[0]).toHaveTextContent('© Sociedade Bíblica do Brasil');
  });

  it('shares translation selector between Liturgy and Bible tabs and promotes default to NTLH when configured (E05-REQ-09, E05-REQ-10)', async () => {
    window.history.replaceState(null, '', '/liturgia');
    const storage = createLocalStorageAdapter('liturgy-sync-test:');

    const ntlhTranslation: Translation = {
      id: API_BIBLE_NTLH_TRANSLATION_ID,
      source: 'api-bible',
      rawId: 'acef2bc597c450a1-01',
      language: 'pt',
      name: 'Nova Tradução na Linguagem de Hoje',
      shortName: 'NTLH',
      scope: 'full',
      bookCount: 66,
      license: API_BIBLE_LICENSE_LABEL,
      requiresAttribution: true,
      attribution: '© Sociedade Bíblica do Brasil',
    };
    const fullCatalog: readonly Translation[] = [ntlhTranslation, ...STATIC_TRANSLATIONS_SEED];

    const catalogService: BibleCatalogService = {
      getSeedTranslations: () => STATIC_TRANSLATIONS_SEED,
      loadCatalog: vi.fn().mockResolvedValue(fullCatalog),
      getBooksForTranslation: vi.fn().mockImplementation(async (translationId: TranslationId) => {
        const found = fullCatalog.find((t) => t.id === translationId);
        return getBooksForScope(found?.scope ?? 'full');
      }),
    };

    const loadDay = vi.fn().mockImplementation(async (date: string, translationId: TranslationId) => {
      const base = makeWeekdayDay(date);
      const found = fullCatalog.find((t) => t.id === translationId);
      return {
        ...base,
        readings: base.readings.map((reading) => ({
          ...reading,
          attribution: found?.attribution,
          passage: {
            ...reading.passage,
            translationId,
            translationName: found?.name ?? translationId,
            attribution: found?.attribution,
          },
        })),
      };
    });

    const loadChapter = vi.fn().mockImplementation(
      async (target: ReadingTarget): Promise<Passage> => ({
        translationId: target.translationId,
        translationName:
          fullCatalog.find((t) => t.id === target.translationId)?.name ?? target.translationId,
        language: 'pt',
        bookId: target.bookId,
        bookName: target.bookId === 'MAT' ? 'Mateus' : 'Gênesis',
        chapter: target.chapter,
        verses: [{ number: 1, text: `Capítulo em ${target.translationId}` }],
        scope: { kind: 'chapter' },
        referenceLabel: `${target.bookId === 'MAT' ? 'Mateus' : 'Gênesis'} ${target.chapter}`,
      }),
    );

    const readerService: BibleReaderService = {
      getInitialTarget: () => ({
        translationId: 'bible-api:blivre',
        bookId: 'GEN',
        chapter: 1,
      }),
      loadChapter,
    };

    render(
      <App
        storage={storage}
        catalogService={catalogService}
        readerService={readerService}
        liturgyService={{ loadDay }}
      />,
    );

    // Promoted automatically to NTLH on Liturgy tab
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Tradução atual: NTLH · PT/i })).toBeInTheDocument();
    });
    expect(loadDay).toHaveBeenCalledWith(
      expect.any(String),
      API_BIBLE_NTLH_TRANSLATION_ID,
      expect.objectContaining({ language: 'pt' }),
    );

    // Open TranslationSheet from Liturgy header and pick BLT (nt-only)
    fireEvent.click(screen.getByRole('button', { name: /Tradução atual: NTLH · PT/i }));
    const dialog = screen.getByRole('dialog', { name: /Escolher Bíblia/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /Bíblia Livre para Todos \(NT\)/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Tradução atual: BLT · PT/i })).toBeInTheDocument();
    });
    expect(loadDay).toHaveBeenLastCalledWith(
      expect.any(String),
      'bible-api:blt',
      expect.objectContaining({
        language: 'pt',
        translationScope: 'nt-only',
        defaultFullPtTranslationId: API_BIBLE_NTLH_TRANSLATION_ID,
      }),
    );

    // Switch to Bible tab -> inherits BLT and adjusts GEN 1 -> MAT 1 via resolveValidReference
    fireEvent.click(screen.getByRole('button', { name: 'Bíblia' }));
    expect(await screen.findByText(/Capítulo em bible-api:blt/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Mateus 1' })).toBeInTheDocument();
  });

  it('does not re-trigger loadDay or reset active reading tab when translationScope or defaultFullPtTranslationId hydrates on a full translation (OKR-1, OKR-4)', async () => {
    const loadDay = vi.fn().mockResolvedValue(makeWeekdayDay('2026-12-23'));
    const service: LiturgyService = { loadDay };

    const { rerender } = render(
      <LiturgyPage
        service={service}
        translationId="bible-api:blivre"
        language="pt"
        initialDate="2026-12-23"
      />,
    );

    await waitFor(() => {
      expect(screen.getAllByRole('tab')).toHaveLength(3);
    });
    expect(loadDay).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('tab', { name: 'Evangelho' }));
    expect(screen.getByRole('tab', { name: 'Evangelho' })).toHaveAttribute('aria-selected', 'true');

    // Catalog hydrates translationScope undefined -> 'full' and defaultFullPtTranslationId
    rerender(
      <LiturgyPage
        service={service}
        translationId="bible-api:blivre"
        language="pt"
        translationScope="full"
        defaultFullPtTranslationId={API_BIBLE_NTLH_TRANSLATION_ID}
        initialDate="2026-12-23"
      />,
    );

    expect(loadDay).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('tab', { name: 'Evangelho' })).toHaveAttribute('aria-selected', 'true');
  });

  it('waits for catalog reconciliation when saved active translation is api-bible:NTLH and configured:false, persists blivre, makes zero api-bible calls, and shows no alert (E05-REQ-06)', async () => {
    window.history.replaceState(null, '', '/liturgia');
    const storage = createLocalStorageAdapter('liturgy-rollback-test:');
    storage.set(ACTIVE_TRANSLATION_KEY, API_BIBLE_NTLH_TRANSLATION_ID);

    const catalogDeferred = createDeferred<readonly Translation[]>();
    const getBooksForTranslation = vi.fn().mockResolvedValue(getBooksForScope('full'));
    const catalogService: BibleCatalogService = {
      getSeedTranslations: () => STATIC_TRANSLATIONS_SEED,
      loadCatalog: vi.fn().mockReturnValue(catalogDeferred.promise),
      getBooksForTranslation,
    };

    const loadDay = vi.fn().mockImplementation(async (date: string) => makeWeekdayDay(date));
    const loadChapter = vi.fn();

    render(
      <App
        storage={storage}
        catalogService={catalogService}
        readerService={{
          getInitialTarget: () => ({
            translationId: API_BIBLE_NTLH_TRANSLATION_ID,
            bookId: 'JHN',
            chapter: 1,
          }),
          loadChapter,
        }}
        liturgyService={{ loadDay }}
      />,
    );

    // While catalog is settling, shows skeleton and makes ZERO premature api-bible calls
    expect(screen.getByRole('status', { name: 'Carregando liturgia' })).toBeInTheDocument();
    expect(loadDay).not.toHaveBeenCalled();
    expect(getBooksForTranslation).not.toHaveBeenCalled();

    // Catalog resolves without NTLH (configured: false)
    await act(async () => {
      catalogDeferred.resolve(STATIC_TRANSLATIONS_SEED);
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Tradução atual: BLivre · PT/i })).toBeInTheDocument();
    });

    expect(loadDay).toHaveBeenCalledTimes(1);
    expect(loadDay).toHaveBeenCalledWith(
      expect.any(String),
      'bible-api:blivre',
      expect.objectContaining({ language: 'pt' }),
    );
    expect(storage.get(ACTIVE_TRANSLATION_KEY)).toBe('bible-api:blivre');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(getBooksForTranslation).not.toHaveBeenCalled();
    expect(loadChapter).not.toHaveBeenCalled();
  });

  it('keeps header pill synced on Bible tab when getBooksForTranslation fails and does not mark ntlh-promoted when NTLH is unavailable (E05-REQ-09)', async () => {
    window.history.replaceState(null, '', '/');
    const storage = createLocalStorageAdapter('bible-no-ntlh-promo:');

    const getBooksForTranslation = vi
      .fn()
      .mockResolvedValueOnce(getBooksForScope('full'))
      .mockRejectedValueOnce(
        new AppError({
          code: 'UNAVAILABLE',
          message: 'Não foi possível carregar os livros desta tradução.',
          retryable: true,
        }),
      );

    const catalogService: BibleCatalogService = {
      getSeedTranslations: () => STATIC_TRANSLATIONS_SEED,
      loadCatalog: vi.fn().mockResolvedValue(STATIC_TRANSLATIONS_SEED),
      getBooksForTranslation,
    };

    const loadChapter = vi.fn().mockResolvedValue({
      translationId: 'bible-api:blivre',
      translationName: 'Bíblia Livre',
      language: 'pt',
      bookId: 'JHN',
      bookName: 'João',
      chapter: 1,
      verses: [{ number: 1, text: 'No princípio era o Verbo.' }],
      scope: { kind: 'chapter' },
      referenceLabel: 'João 1',
    } satisfies Passage);

    render(
      <App
        storage={storage}
        catalogService={catalogService}
        readerService={{
          getInitialTarget: () => ({
            translationId: 'bible-api:blivre',
            bookId: 'JHN',
            chapter: 1,
          }),
          loadChapter,
        }}
      />,
    );

    expect(await screen.findByRole('heading', { name: 'João 1' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tradução atual: BLivre · PT/i }));
    const dialog = screen.getByRole('dialog', { name: /Escolher Bíblia/i });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Almeida Revista e Corrigida 1911/i }),
    );

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Tradução atual: ARC 1911 · PT/i }),
    ).toBeInTheDocument();
    expect(storage.get(NTLH_PROMOTED_KEY)).toBeNull();
  });
});
