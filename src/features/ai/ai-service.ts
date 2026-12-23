import {
  CHUNK_IDLE_TIMEOUT_MS,
  FIRST_TOKEN_TIMEOUT_MS,
  getOpenRouterModel,
  MAX_PASSAGE_CHARS,
} from '../../app/config';
import {
  buildExplanationPrompt,
  buildHistoricalContextPrompt,
  parseExplanation,
} from '../../domain/ai';
import type {
  AiProvider,
  Explanation,
  ExplanationRequest,
  PreparedPrompt,
  UserAiSession,
} from '../../domain/ai';
import { AppError, isAppError } from '../../domain/shared/app-error';

export interface AiServiceOptions {
  readonly provider: AiProvider;
  readonly model?: string;
  readonly firstTokenTimeoutMs?: number;
  readonly chunkIdleTimeoutMs?: number;
  readonly maxPassageChars?: number;
}

export interface StreamExplanationCallbacks {
  readonly onDelta: (accumulatedText: string, explanation: Explanation) => void;
  readonly onComplete: (explanation: Explanation) => void;
}

export interface AiService {
  readonly model: string;
  readonly maxPassageChars: number;
  preparePrompt(request: ExplanationRequest): PreparedPrompt;
  streamExplanation(input: {
    readonly request: ExplanationRequest;
    readonly prompt: PreparedPrompt;
    readonly session: UserAiSession;
    readonly signal: AbortSignal;
    readonly callbacks: StreamExplanationCallbacks;
  }): Promise<Explanation>;
}

const MARK_START = 'ai:start';
const MARK_FIRST_TOKEN = 'ai:first-token';
const MARK_COMPLETE = 'ai:complete';

function safeMark(name: string): void {
  try {
    globalThis.performance?.mark?.(name);
  } catch {
    // Telemetria local não pode interromper o fluxo.
  }
}

function safeMeasure(name: string, startMark: string, endMark: string): void {
  try {
    globalThis.performance?.measure?.(name, startMark, endMark);
  } catch {
    // Telemetria local não pode interromper o fluxo.
  }
}

function buildModeExplanation(
  request: ExplanationRequest,
  rawText: string,
  model: string,
): Explanation {
  if (request.mode === 'historical-context') {
    const trimmed = rawText.trim();
    return {
      referenceLabel: request.passage.referenceLabel,
      sections: trimmed ? [{ kind: 'raw', heading: '', content: trimmed }] : [],
      rawText,
      model,
      generatedAt: new Date().toISOString(),
    };
  }
  return parseExplanation(rawText, {
    referenceLabel: request.passage.referenceLabel,
    model,
  });
}

export function createAiService(options: AiServiceOptions): AiService {
  const model = options.model ?? getOpenRouterModel();
  const firstTokenTimeoutMs = options.firstTokenTimeoutMs ?? FIRST_TOKEN_TIMEOUT_MS;
  const chunkIdleTimeoutMs = options.chunkIdleTimeoutMs ?? CHUNK_IDLE_TIMEOUT_MS;
  const maxPassageChars = options.maxPassageChars ?? MAX_PASSAGE_CHARS;

  return {
    model,
    maxPassageChars,

    preparePrompt(request: ExplanationRequest): PreparedPrompt {
      if (request.mode === 'historical-context') {
        return buildHistoricalContextPrompt(request, maxPassageChars);
      }
      return buildExplanationPrompt(request, maxPassageChars);
    },

    async streamExplanation({ request, prompt, session, signal, callbacks }): Promise<Explanation> {
      const isHistorical = request.mode === 'historical-context';
      const timeoutMessage = isHistorical
        ? 'O contexto histórico demorou mais do que o esperado. Você pode abrir o trecho direto no Gemini com o texto já pronto.'
        : 'A explicação demorou mais do que o esperado. Você pode abrir o trecho direto no Gemini com o texto já pronto.';
      const emptyMessage = isHistorical
        ? 'O serviço gratuito retornou uma resposta vazia. Você pode abrir o contexto histórico direto no Gemini.'
        : 'O serviço gratuito retornou uma resposta vazia. Você pode abrir esta explicação direto no Gemini.';
      const genericNetworkMessage = isHistorical
        ? 'Não foi possível concluir o contexto histórico agora. Você pode abrir o trecho direto no Gemini.'
        : 'Não foi possível concluir a explicação agora. Você pode abrir o trecho direto no Gemini.';

      const controller = new AbortController();
      let timedOut = false;

      const onExternalAbort = () => {
        controller.abort();
      };

      if (signal.aborted) {
        controller.abort();
        throw new DOMException('Aborted', 'AbortError');
      }
      signal.addEventListener('abort', onExternalAbort, { once: true });

      let timerId: ReturnType<typeof setTimeout> | null = null;
      const clearTimer = () => {
        if (timerId !== null) {
          clearTimeout(timerId);
          timerId = null;
        }
      };
      const armTimer = (ms: number) => {
        clearTimer();
        timerId = setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, ms);
      };

      let accumulated = '';
      let activeModel = model;
      let sawFirstToken = false;

      safeMark(MARK_START);
      armTimer(firstTokenTimeoutMs);

      try {
        for await (const event of options.provider.streamExplanation({
          prompt,
          session,
          model,
          signal: controller.signal,
        })) {
          if (controller.signal.aborted) {
            break;
          }

          if (event.type === 'delta') {
            if (!sawFirstToken) {
              sawFirstToken = true;
              safeMark(MARK_FIRST_TOKEN);
              safeMeasure(MARK_FIRST_TOKEN, MARK_START, MARK_FIRST_TOKEN);
            }
            armTimer(chunkIdleTimeoutMs);
            accumulated += event.text;
            const partial = buildModeExplanation(request, accumulated, activeModel);
            callbacks.onDelta(accumulated, partial);
          } else if (event.type === 'done') {
            activeModel = event.model || activeModel;
          }
        }

        if (timedOut) {
          throw new AppError({
            code: 'NETWORK',
            message: timeoutMessage,
            retryable: true,
          });
        }

        if (signal.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }

        if (accumulated.trim().length === 0) {
          throw new AppError({
            code: 'UNAVAILABLE',
            message: emptyMessage,
            retryable: true,
          });
        }

        const finalExplanation = buildModeExplanation(request, accumulated, activeModel);
        safeMark(MARK_COMPLETE);
        safeMeasure(MARK_COMPLETE, MARK_START, MARK_COMPLETE);
        callbacks.onComplete(finalExplanation);
        return finalExplanation;
      } catch (error) {
        if (timedOut) {
          throw new AppError({
            code: 'NETWORK',
            message: timeoutMessage,
            retryable: true,
            cause: error,
          });
        }
        if (signal.aborted) {
          throw error;
        }
        if (isAppError(error)) {
          throw error;
        }
        throw new AppError({
          code: 'NETWORK',
          message: genericNetworkMessage,
          retryable: true,
          cause: error,
        });
      } finally {
        clearTimer();
        signal.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}
