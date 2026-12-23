import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ExplanationRequest, GeminiFallbackAdapter, PreparedPrompt } from '../../../domain/ai';
import { ExplanationDrawer } from '../ExplanationDrawer';

const sampleRequest: ExplanationRequest = {
  passage: {
    translationId: 'bible-api:blivre',
    translationName: 'Bíblia Livre',
    language: 'pt',
    bookId: 'JHN',
    bookName: 'João',
    chapter: 15,
    verses: [{ number: 4, text: 'Permanecei em mim.' }],
    scope: { kind: 'verses', numbers: [4] },
    referenceLabel: 'João 15:4',
  },
  source: { kind: 'bible' },
};

const samplePrompt: PreparedPrompt = {
  systemPrompt: 'sys',
  userPrompt: 'usr',
  combinedPromptForGemini: 'Prompt completo para Gemini',
  characterCount: 18,
};

const okFallback: GeminiFallbackAdapter = {
  copyAndOpen: vi.fn(async () => ({ copied: true, url: 'https://gemini.google.com/app' })),
};

describe('ExplanationDrawer', () => {
  it('renders disconnected state with Gemini primary button and OpenRouter connect option', () => {
    const onConnect = vi.fn();
    render(
      <ExplanationDrawer
        request={sampleRequest}
        state={{ status: 'disconnected', prompt: samplePrompt }}
        geminiFallback={okFallback}
        onClose={vi.fn()}
        onConnect={onConnect}
        onRetry={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('button', { name: /Copiar prompt e abrir no Gemini/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Conectar conta gratuita OpenRouter/i }));
    expect(onConnect).toHaveBeenCalledTimes(1);
  });

  it('renders manual-copy fallback textarea when clipboard write is blocked', async () => {
    const blockedFallback: GeminiFallbackAdapter = {
      copyAndOpen: vi.fn(async () => ({ copied: false, url: 'https://gemini.google.com/app' })),
    };
    render(
      <ExplanationDrawer
        request={sampleRequest}
        state={{ status: 'disconnected', prompt: samplePrompt }}
        geminiFallback={blockedFallback}
        onClose={vi.fn()}
        onConnect={vi.fn()}
        onRetry={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Copiar prompt e abrir no Gemini/i }));
    await waitFor(() => {
      expect(screen.getByLabelText('Prompt pronto para copiar')).toHaveValue(
        'Prompt completo para Gemini',
      );
    });
    expect(screen.getByRole('link', { name: /Abrir Gemini/i })).toBeInTheDocument();
  });

  it('renders structured sections and applies --reading-font-size to explanation body', () => {
    render(
      <ExplanationDrawer
        request={sampleRequest}
        state={{
          status: 'complete',
          prompt: samplePrompt,
          explanation: {
            referenceLabel: 'João 15:4',
            rawText: 'raw',
            model: 'openrouter/free',
            generatedAt: '2026-12-23T12:00:00.000Z',
            sections: [
              { kind: 'simple', heading: 'Em linguagem simples', content: 'Texto simples.' },
              { kind: 'application', heading: 'Como aplicar hoje', content: 'Texto prático.' },
            ],
          },
        }}
        geminiFallback={okFallback}
        onClose={vi.fn()}
        onConnect={vi.fn()}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByText('Em linguagem simples')).toBeInTheDocument();
    expect(screen.getByText('Como aplicar hoje')).toBeInTheDocument();
    expect(screen.getByText('Texto simples.')).toHaveStyle({
      fontSize: 'var(--reading-font-size)',
    });
  });

  it('renders too-long warning state and closes via button or Escape', () => {
    const onClose = vi.fn();
    render(
      <ExplanationDrawer
        request={sampleRequest}
        state={{
          status: 'too-long',
          message: 'Este capítulo passa de 12.000 caracteres.',
        }}
        geminiFallback={okFallback}
        onClose={onClose}
        onConnect={vi.fn()}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('12.000 caracteres');
    fireEvent.click(screen.getByRole('button', { name: 'Voltar e selecionar versículos' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders AUTH_EXPIRED error with reconnect button and RATE_LIMITED error with retry button', () => {
    const onConnect = vi.fn();
    const onRetry = vi.fn();
    const { rerender } = render(
      <ExplanationDrawer
        request={sampleRequest}
        state={{
          status: 'error',
          code: 'AUTH_EXPIRED',
          message: 'Sua conexão expirou.',
          prompt: samplePrompt,
        }}
        geminiFallback={okFallback}
        onClose={vi.fn()}
        onConnect={onConnect}
        onRetry={onRetry}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reconectar conta gratuita' }));
    expect(onConnect).toHaveBeenCalledTimes(1);

    rerender(
      <ExplanationDrawer
        request={sampleRequest}
        state={{
          status: 'error',
          code: 'RATE_LIMITED',
          message: 'Limite atingido.',
          prompt: samplePrompt,
        }}
        geminiFallback={okFallback}
        onClose={vi.fn()}
        onConnect={onConnect}
        onRetry={onRetry}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
