import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PKCE_PENDING_KEY } from '../config';
import { App } from '../App';
import { createLocalStorageAdapter } from '../../adapters/local-storage/local-storage-adapter';
import { createLocalAiSessionStore } from '../../adapters/openrouter/local-ai-session-store';
import type {
  AiAuthAdapter,
  ExplanationRequest,
  GeminiFallbackAdapter,
  UserAiSession,
} from '../../domain/ai';
import type { Passage } from '../../domain/bible/types';
import type { LiturgicalDay } from '../../domain/liturgy/types';
import { AppError } from '../../domain/shared/app-error';
import type { AiService } from '../../features/ai/ai-service';
import type { BibleReaderService } from '../../features/bible/bible-reader-service';
import type { LiturgyService } from '../../features/liturgy/liturgy-service';

const samplePassage: Passage = {
  translationId: 'bible-api:blivre',
  translationName: 'Bíblia Livre',
  language: 'pt',
  bookId: 'JHN',
  bookName: 'João',
  chapter: 15,
  verses: [{ number: 4, text: 'Permanecei em mim.' }],
  scope: { kind: 'verses', numbers: [4] },
  referenceLabel: 'João 15:4',
};

const pendingRequest: ExplanationRequest = {
  passage: samplePassage,
  source: {
    kind: 'liturgy',
    date: '2026-12-23',
    dayTitle: 'Quarta-feira',
    readingSlot: 'gospel',
    readingLabel: 'Evangelho',
  },
};

const sampleDay: LiturgicalDay = {
  date: '2026-12-23',
  title: 'Quarta-feira',
  season: 'advent',
  color: 'purple',
  readings: [
    {
      slot: 'gospel',
      label: 'Evangelho',
      referenceLabel: 'João 15:4',
      passage: samplePassage,
      usedFallbackPd: false,
    },
  ],
};

function createStubReader(): BibleReaderService {
  return {
    getInitialTarget: () => ({
      translationId: 'bible-api:blivre',
      bookId: 'JHN',
      chapter: 15,
    }),
    loadChapter: vi.fn(async () => samplePassage),
  };
}

function createStubLiturgy(): LiturgyService {
  return {
    loadDay: vi.fn(async () => sampleDay),
  };
}

describe('App /auth/callback integration', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/auth/callback?code=valid-code');
  });

  it('restores /liturgia, cleans ?code=, saves session, and resumes pending explanation', async () => {
    const storage = createLocalStorageAdapter('app-ai-ok:');
    const aiSessionStore = createLocalAiSessionStore(storage);
    const session: UserAiSession = {
      version: 1,
      provider: 'openrouter',
      accessToken: 'sk-or-callback',
      connectedAt: '2026-12-23T12:00:00.000Z',
    };
    const aiAuthAdapter: AiAuthAdapter = {
      startLogin: vi.fn(),
      completeCallback: vi.fn(async () => ({
        session,
        returnPath: '/liturgia' as const,
        pendingRequest,
      })),
    };
    const aiService: AiService = {
      model: 'openrouter/free',
      maxPassageChars: 12000,
      preparePrompt: () => ({
        systemPrompt: 's',
        userPrompt: 'u',
        combinedPromptForGemini: 'su',
        characterCount: 1,
      }),
      streamExplanation: vi.fn(async ({ callbacks }) => {
        const explanation = {
          referenceLabel: 'João 15:4',
          rawText: 'ok',
          model: 'openrouter/free',
          generatedAt: '2026-12-23T12:00:00.000Z',
          sections: [
            { kind: 'simple' as const, heading: 'Em linguagem simples', content: 'Explicação retomada.' },
          ],
        };
        callbacks.onComplete(explanation);
        return explanation;
      }),
    };
    const geminiFallback: GeminiFallbackAdapter = {
      copyAndOpen: vi.fn(async () => ({ copied: true, url: 'https://gemini.google.com/app' })),
    };

    render(
      <App
        storage={storage}
        readerService={createStubReader()}
        liturgyService={createStubLiturgy()}
        aiSessionStore={aiSessionStore}
        aiAuthAdapter={aiAuthAdapter}
        aiService={aiService}
        geminiFallback={geminiFallback}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Explicação retomada.')).toBeInTheDocument();
    });
    expect(window.location.pathname).toBe('/liturgia');
    expect(window.location.search).toBe('');
    expect(aiSessionStore.load()?.accessToken).toBe('sk-or-callback');
    expect(screen.queryByRole('button', { name: 'Explicar leitura' })).not.toBeInTheDocument();
  });

  it('restores route and opens Gemini fallback when OAuth callback fails', async () => {
    window.sessionStorage.setItem(
      PKCE_PENDING_KEY,
      JSON.stringify({
        version: 1,
        codeVerifier: 'v',
        createdAt: '2026-12-23T12:00:00.000Z',
        returnPath: '/liturgia',
        pendingRequest,
      }),
    );

    const storage = createLocalStorageAdapter('app-ai-err:');
    const aiSessionStore = createLocalAiSessionStore(storage);
    const aiAuthAdapter: AiAuthAdapter = {
      startLogin: vi.fn(),
      completeCallback: vi.fn(async () => {
        throw new AppError({
          code: 'AUTH_EXPIRED',
          message: 'Não foi possível concluir a conexão.',
          retryable: false,
        });
      }),
    };
    const aiService: AiService = {
      model: 'openrouter/free',
      maxPassageChars: 12000,
      preparePrompt: () => ({
        systemPrompt: 's',
        userPrompt: 'u',
        combinedPromptForGemini: 'su',
        characterCount: 1,
      }),
      streamExplanation: vi.fn(),
    };
    const geminiFallback: GeminiFallbackAdapter = {
      copyAndOpen: vi.fn(async () => ({ copied: true, url: 'https://gemini.google.com/app' })),
    };

    render(
      <App
        storage={storage}
        readerService={createStubReader()}
        liturgyService={createStubLiturgy()}
        aiSessionStore={aiSessionStore}
        aiAuthAdapter={aiAuthAdapter}
        aiService={aiService}
        geminiFallback={geminiFallback}
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Copiar prompt e abrir no Gemini/i }),
      ).toBeInTheDocument();
    });
    expect(window.location.pathname).toBe('/liturgia');
    expect(window.location.search).toBe('');
  });

  it('restores historical-context tab after /auth/callback when pendingRequest.mode is historical-context', async () => {
    const storage = createLocalStorageAdapter('app-ai-hist-cb:');
    const aiSessionStore = createLocalAiSessionStore(storage);
    const session: UserAiSession = {
      version: 1,
      provider: 'openrouter',
      accessToken: 'sk-or-hist',
      connectedAt: '2026-12-23T12:00:00.000Z',
    };
    const aiAuthAdapter: AiAuthAdapter = {
      startLogin: vi.fn(),
      completeCallback: vi.fn(async () => ({
        session,
        returnPath: '/' as const,
        pendingRequest: {
          passage: samplePassage,
          source: { kind: 'bible' as const },
          mode: 'historical-context' as const,
        },
      })),
    };
    const aiService: AiService = {
      model: 'openrouter/free',
      maxPassageChars: 12000,
      preparePrompt: () => ({
        systemPrompt: 's-hist',
        userPrompt: 'u-hist',
        combinedPromptForGemini: 'su-hist',
        characterCount: 1,
      }),
      streamExplanation: vi.fn(async ({ callbacks }) => {
        const explanation = {
          referenceLabel: 'João 15:4',
          rawText: 'Contexto histórico retomado.',
          model: 'openrouter/free',
          generatedAt: '2026-12-23T12:00:00.000Z',
          sections: [{ kind: 'raw' as const, heading: '', content: 'Contexto histórico retomado.' }],
        };
        callbacks.onComplete(explanation);
        return explanation;
      }),
    };
    const geminiFallback: GeminiFallbackAdapter = {
      copyAndOpen: vi.fn(async () => ({ copied: true, url: 'https://gemini.google.com/app' })),
    };

    render(
      <App
        storage={storage}
        readerService={createStubReader()}
        liturgyService={createStubLiturgy()}
        aiSessionStore={aiSessionStore}
        aiAuthAdapter={aiAuthAdapter}
        aiService={aiService}
        geminiFallback={geminiFallback}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Contexto histórico retomado.')).toBeInTheDocument();
    });
    expect(screen.getByRole('tab', { name: 'Contexto histórico' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(window.location.pathname).toBe('/');
  });
});

describe('App historical-context tab independence and abort handling', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('keeps explanation and historical-context tab states independent and aborts active stream on tab switch', async () => {
    const storage = createLocalStorageAdapter('app-ai-tabs:');
    const aiSessionStore = createLocalAiSessionStore(storage);
    aiSessionStore.save({
      version: 1,
      provider: 'openrouter',
      accessToken: 'sk-or-tabs',
      connectedAt: '2026-12-23T12:00:00.000Z',
    });

    const abortedSignals: AbortSignal[] = [];
    const streamExplanation = vi.fn(async ({ request, signal, callbacks }) => {
      if (request.mode === 'historical-context') {
        abortedSignals.push(signal);
        await new Promise<void>((_, reject) => {
          signal.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }
      const explanation = {
        referenceLabel: 'João 15',
        rawText: '## Em linguagem simples\nExplicação preservada.',
        model: 'openrouter/free',
        generatedAt: '2026-12-23T12:00:00.000Z',
        sections: [
          { kind: 'simple' as const, heading: 'Em linguagem simples', content: 'Explicação preservada.' },
        ],
      };
      callbacks.onComplete(explanation);
      return explanation;
    });

    const aiService: AiService = {
      model: 'openrouter/free',
      maxPassageChars: 12000,
      preparePrompt: (req) => ({
        systemPrompt: req.mode === 'historical-context' ? 'hist' : 'exp',
        userPrompt: 'u',
        combinedPromptForGemini: req.mode === 'historical-context' ? 'hist-gemini' : 'exp-gemini',
        characterCount: 1,
      }),
      streamExplanation,
    };

    render(
      <App
        storage={storage}
        readerService={createStubReader()}
        liturgyService={createStubLiturgy()}
        aiSessionStore={aiSessionStore}
        aiService={aiService}
        geminiFallback={{
          copyAndOpen: vi.fn(async () => ({ copied: true, url: 'https://gemini.google.com/app' })),
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('explain-chapter-top')).toBeInTheDocument();
    });

    // 1. Open Explicação and wait for completion
    fireEvent.click(screen.getByTestId('explain-chapter-top'));
    await waitFor(() => {
      expect(screen.getByText('Explicação preservada.')).toBeInTheDocument();
    });
    expect(streamExplanation).toHaveBeenCalledTimes(1);

    // 2. Switch to Contexto histórico -> starts independent stream
    fireEvent.click(screen.getByRole('tab', { name: 'Contexto histórico' }));
    await waitFor(() => {
      expect(
        screen.getByText('Reunindo o contexto histórico… pode levar até 1 minuto.'),
      ).toBeInTheDocument();
    });
    expect(streamExplanation).toHaveBeenCalledTimes(2);

    // 3. Switch back to Explicação while historical-context is still connecting -> aborts stream and shows preserved explanation without re-fetching
    fireEvent.click(screen.getByRole('tab', { name: 'Explicação' }));
    expect(abortedSignals[0]?.aborted).toBe(true);
    expect(screen.getByText('Explicação preservada.')).toBeInTheDocument();
    expect(streamExplanation).toHaveBeenCalledTimes(2);
  });

  it('shows Gemini fallback without auto-retry when historical-context fails with RATE_LIMITED', async () => {
    const storage = createLocalStorageAdapter('app-ai-429:');
    const aiSessionStore = createLocalAiSessionStore(storage);
    aiSessionStore.save({
      version: 1,
      provider: 'openrouter',
      accessToken: 'sk-or-429',
      connectedAt: '2026-12-23T12:00:00.000Z',
    });

    const streamExplanation = vi.fn(async () => {
      throw new AppError({
        code: 'RATE_LIMITED',
        message: 'Limite gratuito atingido.',
        retryable: true,
      });
    });

    render(
      <App
        storage={storage}
        readerService={createStubReader()}
        liturgyService={createStubLiturgy()}
        aiSessionStore={aiSessionStore}
        aiService={{
          model: 'openrouter/free',
          maxPassageChars: 12000,
          preparePrompt: () => ({
            systemPrompt: 'hist',
            userPrompt: 'u',
            combinedPromptForGemini: 'hist-gemini',
            characterCount: 1,
          }),
          streamExplanation,
        }}
        geminiFallback={{
          copyAndOpen: vi.fn(async () => ({ copied: true, url: 'https://gemini.google.com/app' })),
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('historical-context-chapter-top')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('historical-context-chapter-top'));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Limite gratuito atingido.');
    });
    expect(streamExplanation).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: /Copiar prompt e abrir no Gemini/i }),
    ).toBeInTheDocument();
  });
});
