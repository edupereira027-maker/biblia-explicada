import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AiProvider, ExplanationRequest, UserAiSession } from '../../../domain/ai';
import { createAiService } from '../ai-service';

const request: ExplanationRequest = {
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

const session: UserAiSession = {
  version: 1,
  provider: 'openrouter',
  accessToken: 'sk-or-test',
  connectedAt: '2026-12-23T12:00:00.000Z',
};

describe('createAiService', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('streams explanation and records ai:first-token and ai:complete measures', async () => {
    const measureSpy = vi.spyOn(performance, 'measure');
    const provider: AiProvider = {
      async *streamExplanation() {
        yield { type: 'delta', text: '## Em linguagem simples\n' };
        yield { type: 'delta', text: 'Permanecer em Jesus.\n## Como aplicar hoje\nOre hoje.' };
        yield { type: 'done', model: 'openrouter/free' };
      },
    };
    const service = createAiService({ provider });
    const prompt = service.preparePrompt(request);
    const onDelta = vi.fn();
    const onComplete = vi.fn();

    const result = await service.streamExplanation({
      request,
      prompt,
      session,
      signal: new AbortController().signal,
      callbacks: { onDelta, onComplete },
    });

    expect(onDelta).toHaveBeenCalledTimes(2);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(result.sections).toHaveLength(2);
    expect(measureSpy).toHaveBeenCalledWith('ai:first-token', 'ai:start', 'ai:first-token');
    expect(measureSpy).toHaveBeenCalledWith('ai:complete', 'ai:start', 'ai:complete');
  });

  it('aborts and rejects with NETWORK error when first token times out', async () => {
    vi.useFakeTimers();
    let aborted = false;
    const provider: AiProvider = {
      async *streamExplanation({ signal }) {
        await new Promise<void>((_, reject) => {
          signal.addEventListener('abort', () => {
            aborted = true;
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
        yield { type: 'done', model: 'openrouter/free' };
      },
    };

    const service = createAiService({ provider });
    const prompt = service.preparePrompt(request);

    const promise = service.streamExplanation({
      request,
      prompt,
      session,
      signal: new AbortController().signal,
      callbacks: { onDelta: vi.fn(), onComplete: vi.fn() },
    });

    const expectation = expect(promise).rejects.toMatchObject({ code: 'NETWORK' });
    await vi.advanceTimersByTimeAsync(59999);
    expect(aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expectation;
    expect(aborted).toBe(true);
  });

  it('throws UNAVAILABLE error when stream completes with empty text', async () => {
    const provider: AiProvider = {
      async *streamExplanation() {
        yield { type: 'delta', text: '   \n  ' };
        yield { type: 'done', model: 'openrouter/free' };
      },
    };
    const service = createAiService({ provider });
    const prompt = service.preparePrompt(request);

    await expect(
      service.streamExplanation({
        request,
        prompt,
        session,
        signal: new AbortController().signal,
        callbacks: { onDelta: vi.fn(), onComplete: vi.fn() },
      }),
    ).rejects.toMatchObject({ code: 'UNAVAILABLE', retryable: true });
  });
});
