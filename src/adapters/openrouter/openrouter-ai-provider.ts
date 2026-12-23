import {
  COMPLETION_TEMPERATURE,
  MAX_COMPLETION_TOKENS,
  OPENROUTER_APP_TITLE,
  OPENROUTER_CHAT_COMPLETIONS_URL,
} from '../../app/config';
import type { AiProvider, AiStreamEvent, PreparedPrompt, UserAiSession } from '../../domain/ai';
import { AppError } from '../../domain/shared/app-error';

export interface OpenRouterAiProviderOptions {
  readonly fetchImpl?: typeof fetch;
  readonly referer?: string;
}

function mapHttpStatusToAppError(status: number): AppError {
  if (status === 401 || status === 403) {
    return new AppError({
      code: 'AUTH_EXPIRED',
      message: 'Sua conexão expirou. Desconectamos sua sessão local por segurança.',
      retryable: false,
    });
  }
  if (status === 429) {
    return new AppError({
      code: 'RATE_LIMITED',
      message:
        'O serviço gratuito atingiu o limite de uso neste momento. Você pode abrir esta explicação direto no Gemini com o texto já pronto.',
      retryable: true,
    });
  }
  return new AppError({
    code: 'UNAVAILABLE',
    message:
      'O serviço gratuito está indisponível neste momento. Você pode abrir esta explicação direto no Gemini.',
    retryable: true,
  });
}

function parseSseDataPayload(
  payload: string,
): { readonly done: boolean; readonly text?: string; readonly model?: string } {
  const trimmed = payload.trim();
  if (!trimmed) {
    return { done: false };
  }
  if (trimmed === '[DONE]') {
    return { done: true };
  }

  try {
    const parsed = JSON.parse(trimmed) as {
      model?: unknown;
      choices?: Array<{ delta?: { content?: unknown }; message?: { content?: unknown } }>;
    };
    const model = typeof parsed.model === 'string' ? parsed.model : undefined;
    const choice = parsed.choices?.[0];
    const deltaContent = choice?.delta?.content;
    const messageContent = choice?.message?.content;
    const text =
      typeof deltaContent === 'string'
        ? deltaContent
        : typeof messageContent === 'string'
          ? messageContent
          : undefined;
    return { done: false, text, model };
  } catch {
    return { done: false };
  }
}

export function createOpenRouterAiProvider(
  options: OpenRouterAiProviderOptions = {},
): AiProvider {
  const fetchImpl = options.fetchImpl ?? ((...args) => globalThis.fetch(...args));

  return {
    async *streamExplanation(input: {
      readonly prompt: PreparedPrompt;
      readonly session: UserAiSession;
      readonly model: string;
      readonly signal: AbortSignal;
    }): AsyncGenerator<AiStreamEvent> {
      const { prompt, session, model, signal } = input;
      const referer =
        options.referer ?? (typeof window !== 'undefined' ? window.location.origin : undefined);

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.accessToken}`,
        'X-Title': OPENROUTER_APP_TITLE,
      };
      if (referer) {
        headers['HTTP-Referer'] = referer;
      }

      let response: Response;
      try {
        response = await fetchImpl(OPENROUTER_CHAT_COMPLETIONS_URL, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model,
            stream: true,
            max_tokens: MAX_COMPLETION_TOKENS,
            temperature: COMPLETION_TEMPERATURE,
            messages: [
              { role: 'system', content: prompt.systemPrompt },
              { role: 'user', content: prompt.userPrompt },
            ],
          }),
          signal,
        });
      } catch (cause) {
        if (signal.aborted) {
          throw cause;
        }
        throw new AppError({
          code: 'NETWORK',
          message:
            'Não foi possível conectar ao serviço de explicação. Verifique sua internet ou abra no Gemini.',
          retryable: true,
          cause,
        });
      }

      if (!response.ok) {
        throw mapHttpStatusToAppError(response.status);
      }

      if (!response.body) {
        throw new AppError({
          code: 'UNAVAILABLE',
          message:
            'O serviço gratuito não enviou uma resposta válida. Você pode abrir esta explicação direto no Gemini.',
          retryable: true,
        });
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let activeModel = model;
      let receivedDone = false;

      const processLine = (rawLine: string): AiStreamEvent[] => {
        const line = rawLine.trimEnd();
        if (!line || line.startsWith(':')) {
          return [];
        }
        if (!line.startsWith('data:')) {
          return [];
        }
        const payload = line.slice(5);
        const parsed = parseSseDataPayload(payload);
        if (parsed.model) {
          activeModel = parsed.model;
        }
        if (parsed.done) {
          receivedDone = true;
          return [{ type: 'done', model: activeModel }];
        }
        if (parsed.text && parsed.text.length > 0) {
          return [{ type: 'delta', text: parsed.text }];
        }
        return [];
      };

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            break;
          }
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const events = processLine(line);
            for (const event of events) {
              yield event;
              if (event.type === 'done') {
                return;
              }
            }
          }
        }

        buffer += decoder.decode();
        if (buffer.trim().length > 0) {
          for (const line of buffer.split(/\r?\n/)) {
            const events = processLine(line);
            for (const event of events) {
              yield event;
              if (event.type === 'done') {
                return;
              }
            }
          }
        }

        if (!receivedDone) {
          yield { type: 'done', model: activeModel };
        }
      } catch (cause) {
        if (signal.aborted) {
          throw cause;
        }
        throw new AppError({
          code: 'NETWORK',
          message:
            'A conexão foi interrompida durante a explicação. Você pode abrir o trecho direto no Gemini.',
          retryable: true,
          cause,
        });
      } finally {
        try {
          reader.releaseLock();
        } catch {
          // Ignora se o reader já tiver sido liberado.
        }
      }
    },
  };
}
