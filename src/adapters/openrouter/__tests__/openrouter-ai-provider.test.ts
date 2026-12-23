import { describe, expect, it, vi } from 'vitest';
import type { PreparedPrompt, UserAiSession } from '../../../domain/ai';
import { createOpenRouterAiProvider } from '../openrouter-ai-provider';

const prompt: PreparedPrompt = {
  systemPrompt: 'sys',
  userPrompt: 'usr',
  combinedPromptForGemini: 'sys\n\nusr',
  characterCount: 3,
};

const session: UserAiSession = {
  version: 1,
  provider: 'openrouter',
  accessToken: 'sk-or-v1-token',
  connectedAt: '2026-12-23T12:00:00.000Z',
};

function createSseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

describe('createOpenRouterAiProvider', () => {
  it('streams SSE deltas, ignores malformed lines, and finishes on [DONE]', async () => {
    const fetchImpl = vi.fn(async () =>
      createSseResponse([
        ': comment\n\n',
        'data: {"model":"openrouter/free","choices":[{"delta":{"content":"Olá "}}]}\n\n',
        'data: not-json\n\n',
        'data: {"choices":[{"delta":{"content":"mundo"}}]}\n\n',
        'data: [DONE]\n\n',
      ]),
    );
    const provider = createOpenRouterAiProvider({
      fetchImpl: fetchImpl as typeof fetch,
      referer: 'https://biblia.example',
    });

    const events = [];
    for await (const event of provider.streamExplanation({
      prompt,
      session,
      model: 'openrouter/free',
      signal: new AbortController().signal,
    })) {
      events.push(event);
    }

    expect(events).toEqual([
      { type: 'delta', text: 'Olá ' },
      { type: 'delta', text: 'mundo' },
      { type: 'done', model: 'openrouter/free' },
    ]);
    const call = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const [, init] = call;
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-or-v1-token');
    expect((init.headers as Record<string, string>)['HTTP-Referer']).toBe('https://biblia.example');
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body.model).toBe('google/gemma-4-26b-a4b-it:free');
    expect(body.max_tokens).toBe(4096);
    expect(body.reasoning).toEqual({ enabled: false });
    expect(body.models).toEqual([
      'nvidia/nemotron-3.5-lightning:free',
      'google/gemma-4-31b-it:free',
      'openrouter/free',
    ]);
  });

  it('sends singular model field when an explicit non-default model is configured', async () => {
    const fetchImpl = vi.fn(async () =>
      createSseResponse([
        'data: {"model":"google/gemma-4-26b-a4b-it:free","choices":[{"delta":{"content":"Ok"}}]}\n\n',
        'data: [DONE]\n\n',
      ]),
    );
    const provider = createOpenRouterAiProvider({
      fetchImpl: fetchImpl as typeof fetch,
    });

    const events = [];
    for await (const event of provider.streamExplanation({
      prompt,
      session,
      model: 'google/gemma-4-26b-a4b-it:free',
      signal: new AbortController().signal,
    })) {
      events.push(event);
    }
    expect(events).toHaveLength(2);

    const call = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(call[1].body)) as Record<string, unknown>;
    expect(body.model).toBe('google/gemma-4-26b-a4b-it:free');
    expect(body.models).toBeUndefined();
  });

  it('maps embedded SSE error payloads to AppError codes', async () => {
    const provider = createOpenRouterAiProvider({
      fetchImpl: (async () =>
        createSseResponse([
          'data: {"error":{"code":429,"message":"Rate limited"}}\n\n',
        ])) as typeof fetch,
    });
    const iter = provider
      .streamExplanation({
        prompt,
        session,
        model: 'openrouter/free',
        signal: new AbortController().signal,
      })[Symbol.asyncIterator]();
    await expect(iter.next()).rejects.toMatchObject({ code: 'RATE_LIMITED' });
  });

  it('maps HTTP 401 to AUTH_EXPIRED and HTTP 429 to RATE_LIMITED', async () => {
    const provider401 = createOpenRouterAiProvider({
      fetchImpl: (async () => new Response('', { status: 401 })) as typeof fetch,
    });
    const iter401 = provider401
      .streamExplanation({
        prompt,
        session,
        model: 'openrouter/free',
        signal: new AbortController().signal,
      })[Symbol.asyncIterator]();
    await expect(iter401.next()).rejects.toMatchObject({ code: 'AUTH_EXPIRED' });

    const provider429 = createOpenRouterAiProvider({
      fetchImpl: (async () => new Response('', { status: 429 })) as typeof fetch,
    });
    const iter429 = provider429
      .streamExplanation({
        prompt,
        session,
        model: 'openrouter/free',
        signal: new AbortController().signal,
      })[Symbol.asyncIterator]();
    await expect(iter429.next()).rejects.toMatchObject({ code: 'RATE_LIMITED' });
  });
});
