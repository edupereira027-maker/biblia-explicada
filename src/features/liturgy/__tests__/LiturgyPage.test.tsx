import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MATOS_SOARES_ATTRIBUTION,
  MATOS_SOARES_TRANSLATION_ID,
  MATOS_SOARES_TRANSLATION_NAME,
} from '../../../adapters/pd-local/local-pd-bible-provider';
import type { LiturgicalDay } from '../../../domain/liturgy/types';
import { AppError } from '../../../domain/shared/app-error';
import { getLocalDateIso } from '../../../domain/shared/local-date';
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
});
