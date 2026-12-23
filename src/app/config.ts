export const OPENROUTER_AUTHORIZE_URL = 'https://openrouter.ai/auth';
export const OPENROUTER_KEYS_URL = 'https://openrouter.ai/api/v1/auth/keys';
export const OPENROUTER_CHAT_COMPLETIONS_URL = 'https://openrouter.ai/api/v1/chat/completions';
export const GEMINI_WEB_URL = 'https://gemini.google.com/app';
export const OAUTH_CALLBACK_PATH = '/auth/callback';

export const DEFAULT_OPENROUTER_MODEL = 'openrouter/free';
export const MAX_PASSAGE_CHARS = 12000;
export const MAX_COMPLETION_TOKENS = 1000;
export const COMPLETION_TEMPERATURE = 0.4;
export const FIRST_TOKEN_TIMEOUT_MS = 15000;
export const CHUNK_IDLE_TIMEOUT_MS = 20000;
export const PKCE_PENDING_KEY = 'biblia_explicada:v1:pkce-pending';
export const PKCE_TTL_MS = 600000;
export const OPENROUTER_APP_TITLE = 'Bíblia Explicada';

export function getOpenRouterModel(): string {
  const configured = import.meta.env.VITE_OPENROUTER_MODEL;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim();
  }
  return DEFAULT_OPENROUTER_MODEL;
}
