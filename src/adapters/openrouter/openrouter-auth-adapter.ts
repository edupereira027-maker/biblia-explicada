import {
  OAUTH_CALLBACK_PATH,
  OPENROUTER_AUTHORIZE_URL,
  OPENROUTER_KEYS_URL,
  PKCE_PENDING_KEY,
  PKCE_TTL_MS,
} from '../../app/config';
import type {
  AiAuthAdapter,
  AiCallbackResult,
  PendingAuthContext,
  PendingPkceState,
  ReturnPath,
  UserAiSession,
} from '../../domain/ai';
import { AppError } from '../../domain/shared/app-error';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function generateCodeVerifier(): string {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return toBase64Url(new Uint8Array(digest));
}

function normalizeReturnPath(value: unknown): ReturnPath {
  return value === '/liturgia' ? '/liturgia' : '/';
}

function isValidPendingRequest(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const req = value as Record<string, unknown>;
  if (typeof req.source !== 'object' || req.source === null) {
    return false;
  }
  if (typeof (req.source as Record<string, unknown>).kind !== 'string') {
    return false;
  }
  if (typeof req.passage !== 'object' || req.passage === null) {
    return false;
  }
  return Array.isArray((req.passage as Record<string, unknown>).verses);
}

function isValidPendingPkceState(value: unknown): value is PendingPkceState {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === 1 &&
    typeof candidate.codeVerifier === 'string' &&
    candidate.codeVerifier.length > 0 &&
    typeof candidate.createdAt === 'string' &&
    (candidate.returnPath === '/' || candidate.returnPath === '/liturgia')
  );
}

export interface OpenRouterAuthAdapterOptions {
  readonly fetchImpl?: typeof fetch;
  readonly sessionStorageImpl?: Storage;
  readonly redirect?: (url: string) => void;
  readonly origin?: string;
  readonly now?: () => number;
  readonly pkceTtlMs?: number;
}

export function createOpenRouterAuthAdapter(
  options: OpenRouterAuthAdapterOptions = {},
): AiAuthAdapter {
  const fetchImpl = options.fetchImpl ?? ((...args) => globalThis.fetch(...args));
  const now = options.now ?? (() => Date.now());
  const pkceTtlMs = options.pkceTtlMs ?? PKCE_TTL_MS;
  const redirect =
    options.redirect ??
    ((url: string) => {
      window.location.assign(url);
    });

  const getSessionStorage = (): Storage | null => {
    if (options.sessionStorageImpl) {
      return options.sessionStorageImpl;
    }
    try {
      return globalThis.sessionStorage ?? null;
    } catch {
      return null;
    }
  };

  const getOrigin = (): string => {
    if (options.origin) {
      return options.origin;
    }
    return window.location.origin;
  };

  const readAndClearPendingState = (): PendingPkceState | null => {
    const store = getSessionStorage();
    if (!store) {
      return null;
    }
    let raw: string | null = null;
    try {
      raw = store.getItem(PKCE_PENDING_KEY);
    } catch {
      return null;
    } finally {
      try {
        store.removeItem(PKCE_PENDING_KEY);
      } catch {
        // Ignora falha ao limpar sessionStorage.
      }
    }

    if (!raw) {
      return null;
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isValidPendingPkceState(parsed)) {
        return null;
      }
      if (parsed.pendingRequest !== undefined && !isValidPendingRequest(parsed.pendingRequest)) {
        return {
          version: parsed.version,
          codeVerifier: parsed.codeVerifier,
          createdAt: parsed.createdAt,
          returnPath: parsed.returnPath,
        };
      }
      return parsed;
    } catch {
      return null;
    }
  };

  return {
    async startLogin(context: PendingAuthContext): Promise<void> {
      const store = getSessionStorage();
      if (!store || !globalThis.crypto?.subtle) {
        throw new AppError({
          code: 'UNAVAILABLE',
          message:
            'Não foi possível iniciar a conexão neste navegador. Use a opção de abrir no Gemini.',
          retryable: false,
        });
      }

      const codeVerifier = generateCodeVerifier();
      const codeChallenge = await generateCodeChallenge(codeVerifier);
      const pendingState: PendingPkceState = {
        version: 1,
        codeVerifier,
        createdAt: new Date(now()).toISOString(),
        returnPath: normalizeReturnPath(context.returnPath),
        ...(context.pendingRequest ? { pendingRequest: context.pendingRequest } : {}),
      };

      try {
        store.setItem(PKCE_PENDING_KEY, JSON.stringify(pendingState));
      } catch {
        throw new AppError({
          code: 'UNAVAILABLE',
          message:
            'Não foi possível preparar a conexão neste navegador. Use a opção de abrir no Gemini.',
          retryable: false,
        });
      }

      const callbackUrl = `${getOrigin()}${OAUTH_CALLBACK_PATH}`;
      const authUrl = new URL(OPENROUTER_AUTHORIZE_URL);
      authUrl.searchParams.set('callback_url', callbackUrl);
      authUrl.searchParams.set('code_challenge', codeChallenge);
      authUrl.searchParams.set('code_challenge_method', 'S256');

      redirect(authUrl.toString());
    },

    async completeCallback(callbackUrl: URL, signal?: AbortSignal): Promise<AiCallbackResult> {
      const pendingState = readAndClearPendingState();
      const returnPath: ReturnPath = pendingState ? pendingState.returnPath : '/';
      const pendingRequest = pendingState?.pendingRequest;

      const code = callbackUrl.searchParams.get('code')?.trim();
      const oauthError = callbackUrl.searchParams.get('error');

      if (oauthError) {
        throw new AppError({
          code: 'AUTH_EXPIRED',
          message:
            'A conexão foi cancelada ou recusada. Você pode abrir esta explicação direto no Gemini.',
          retryable: false,
        });
      }

      if (!code || !pendingState) {
        throw new AppError({
          code: 'AUTH_EXPIRED',
          message:
            'Não foi possível concluir a conexão com sua conta gratuita. Você pode usar o Gemini agora mesmo.',
          retryable: false,
        });
      }

      const createdAtMs = Date.parse(pendingState.createdAt);
      if (Number.isNaN(createdAtMs) || now() - createdAtMs > pkceTtlMs) {
        throw new AppError({
          code: 'AUTH_EXPIRED',
          message:
            'O tempo para concluir a conexão expirou. Tente conectar novamente ou abra no Gemini.',
          retryable: false,
        });
      }

      let response: Response;
      try {
        response = await fetchImpl(OPENROUTER_KEYS_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            code,
            code_verifier: pendingState.codeVerifier,
            code_challenge_method: 'S256',
          }),
          signal,
        });
      } catch (cause) {
        if (signal?.aborted) {
          throw cause;
        }
        throw new AppError({
          code: 'NETWORK',
          message:
            'Não foi possível conectar ao serviço agora. Verifique sua internet ou abra no Gemini.',
          retryable: true,
          cause,
        });
      }

      if (!response.ok) {
        throw new AppError({
          code: response.status === 429 ? 'RATE_LIMITED' : 'AUTH_EXPIRED',
          message:
            'Não foi possível validar sua conta gratuita. Tente novamente ou abra no Gemini.',
          retryable: false,
        });
      }

      let key = '';
      try {
        const data = (await response.json()) as { key?: unknown };
        if (typeof data.key === 'string') {
          key = data.key.trim();
        }
      } catch (cause) {
        throw new AppError({
          code: 'PARSE_ERROR',
          message: 'Resposta inesperada ao conectar sua conta. Você pode usar o Gemini.',
          retryable: false,
          cause,
        });
      }

      if (!key) {
        throw new AppError({
          code: 'AUTH_EXPIRED',
          message: 'Não recebemos a chave de acesso da sua conta. Você pode usar o Gemini.',
          retryable: false,
        });
      }

      const session: UserAiSession = {
        version: 1,
        provider: 'openrouter',
        accessToken: key,
        connectedAt: new Date(now()).toISOString(),
      };

      return {
        session,
        returnPath,
        ...(pendingRequest ? { pendingRequest } : {}),
      };
    },
  };
}
