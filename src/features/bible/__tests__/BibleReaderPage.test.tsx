import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../app/App';
import type { Passage } from '../../../domain/bible/types';
import { AppError } from '../../../domain/shared/app-error';
import type { LiturgyService } from '../../liturgy/liturgy-service';
import { DEFAULT_READING_TARGET } from '../bible-reader-service';
import type { BibleReaderService } from '../bible-reader-service';

const samplePassage: Passage = {
  translationId: 'bible-api:blivre',
  translationName: 'Bíblia Livre',
  language: 'pt',
  bookId: 'JHN',
  bookName: 'João',
  chapter: 1,
  scope: { kind: 'chapter' },
  referenceLabel: 'João 1',
  verses: [
    { number: 1, text: 'No princípio era o Verbo, e o Verbo estava com Deus.' },
    { number: 2, text: 'Ele estava no princípio com Deus.' },
  ],
};

describe('App & BibleReaderPage', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('exibe skeleton não bloqueante enquanto carrega e mantém abas Bíblia/Liturgia interativas', async () => {
    let resolveLoad!: (passage: Passage) => void;
    const pending = new Promise<Passage>((resolve) => {
      resolveLoad = resolve;
    });

    const service: BibleReaderService = {
      getInitialTarget: () => DEFAULT_READING_TARGET,
      loadChapter: vi.fn().mockReturnValue(pending),
    };

    const liturgyService: LiturgyService = {
      loadDay: vi.fn().mockReturnValue(new Promise(() => {})),
    };

    render(<App readerService={service} liturgyService={liturgyService} />);

    expect(screen.getByRole('status', { name: /carregando capítulo/i })).toBeInTheDocument();
    const bibleTab = screen.getByRole('button', { name: 'Bíblia' });
    const liturgyTab = screen.getByRole('button', { name: 'Liturgia' });
    expect(bibleTab).toBeEnabled();
    expect(liturgyTab).toBeEnabled();

    resolveLoad(samplePassage);

    expect(await screen.findByText(/No princípio era o Verbo/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'João 1' })).toBeInTheDocument();
    expect(document.querySelector('[data-verse-number="1"]')).not.toBeNull();
    expect(document.querySelector('[data-verse-number="2"]')).not.toBeNull();

    fireEvent.click(liturgyTab);
    expect(screen.getByText('Liturgia Diária')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: /carregando liturgia/i })).toBeInTheDocument();
    expect(liturgyTab).toHaveAttribute('aria-current', 'page');
  });

  it('exibe mensagem amigável em pt-BR quando falha e recarrega ao clicar em "Tentar novamente"', async () => {
    const loadChapter = vi
      .fn()
      .mockRejectedValueOnce(
        new AppError({
          code: 'NETWORK',
          message:
            'Não foi possível carregar este capítulo. Verifique sua conexão e tente novamente.',
          retryable: true,
        }),
      )
      .mockResolvedValueOnce(samplePassage);

    const service: BibleReaderService = {
      getInitialTarget: () => DEFAULT_READING_TARGET,
      loadChapter,
    };

    const liturgyService: LiturgyService = {
      loadDay: vi.fn().mockReturnValue(new Promise(() => {})),
    };

    render(<App readerService={service} liturgyService={liturgyService} />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'Não foi possível carregar este capítulo. Verifique sua conexão e tente novamente.',
    );
    expect(alert.textContent).not.toMatch(/404|429|500|CORS|JSON|USFM/);

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    await waitFor(() => {
      expect(loadChapter).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText(/No princípio era o Verbo/i)).toBeInTheDocument();
  });
});
