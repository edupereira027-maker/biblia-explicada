import { render, screen, waitFor } from '@testing-library/react';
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
    expect(screen.queryByRole('button', { name: 'Explicar esta leitura' })).not.toBeInTheDocument();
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
});
