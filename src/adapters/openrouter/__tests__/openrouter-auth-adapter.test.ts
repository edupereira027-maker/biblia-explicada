import { describe, expect, it, vi } from 'vitest';
import { PKCE_PENDING_KEY } from '../../../app/config';
import { createOpenRouterAuthAdapter } from '../openrouter-auth-adapter';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('createOpenRouterAuthAdapter', () => {
  it('stores PKCE state in sessionStorage and redirects with S256 challenge', async () => {
    const sessionStorageImpl = createMemoryStorage();
    const redirect = vi.fn();
    const adapter = createOpenRouterAuthAdapter({
      sessionStorageImpl,
      redirect,
      origin: 'https://biblia.example',
      now: () => Date.parse('2026-12-23T12:00:00.000Z'),
    });

    await adapter.startLogin({ returnPath: '/liturgia' });

    expect(redirect).toHaveBeenCalledTimes(1);
    const redirectedUrl = new URL(redirect.mock.calls[0][0] as string);
    expect(redirectedUrl.origin).toBe('https://openrouter.ai');
    expect(redirectedUrl.searchParams.get('code_challenge_method')).toBe('S256');
    expect(redirectedUrl.searchParams.get('callback_url')).toBe(
      'https://biblia.example/auth/callback',
    );
    expect(sessionStorageImpl.getItem(PKCE_PENDING_KEY)).toBeTruthy();
  });

  it('exchanges callback code, returns session + returnPath, and clears pkce-pending', async () => {
    const sessionStorageImpl = createMemoryStorage();
    sessionStorageImpl.setItem(
      PKCE_PENDING_KEY,
      JSON.stringify({
        version: 1,
        codeVerifier: 'verifier-123',
        createdAt: '2026-12-23T12:00:00.000Z',
        returnPath: '/liturgia',
      }),
    );

    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ key: 'sk-or-v1-abc' }), { status: 200 }),
    );
    const adapter = createOpenRouterAuthAdapter({
      sessionStorageImpl,
      fetchImpl: fetchImpl as typeof fetch,
      now: () => Date.parse('2026-12-23T12:02:00.000Z'),
    });

    const result = await adapter.completeCallback(
      new URL('https://biblia.example/auth/callback?code=auth-code-99'),
    );

    expect(result.session.accessToken).toBe('sk-or-v1-abc');
    expect(result.returnPath).toBe('/liturgia');
    expect(sessionStorageImpl.getItem(PKCE_PENDING_KEY)).toBeNull();
  });

  it('clears pkce-pending and throws AUTH_EXPIRED when PKCE state is expired', async () => {
    const sessionStorageImpl = createMemoryStorage();
    sessionStorageImpl.setItem(
      PKCE_PENDING_KEY,
      JSON.stringify({
        version: 1,
        codeVerifier: 'verifier-old',
        createdAt: '2026-12-23T11:00:00.000Z',
        returnPath: '/',
      }),
    );

    const adapter = createOpenRouterAuthAdapter({
      sessionStorageImpl,
      now: () => Date.parse('2026-12-23T12:00:00.000Z'),
    });

    await expect(
      adapter.completeCallback(new URL('https://biblia.example/auth/callback?code=late')),
    ).rejects.toMatchObject({ code: 'AUTH_EXPIRED' });
    expect(sessionStorageImpl.getItem(PKCE_PENDING_KEY)).toBeNull();
  });

  it('drops malformed pendingRequest while completing valid callback', async () => {
    const sessionStorageImpl = createMemoryStorage();
    sessionStorageImpl.setItem(
      PKCE_PENDING_KEY,
      JSON.stringify({
        version: 1,
        codeVerifier: 'verifier-456',
        createdAt: '2026-12-23T12:00:00.000Z',
        returnPath: '/',
        pendingRequest: { source: { kind: 'bible' }, passage: { verses: 'not-an-array' } },
      }),
    );

    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ key: 'sk-or-v1-ok' }), { status: 200 }),
    );
    const adapter = createOpenRouterAuthAdapter({
      sessionStorageImpl,
      fetchImpl: fetchImpl as typeof fetch,
      now: () => Date.parse('2026-12-23T12:01:00.000Z'),
    });

    const result = await adapter.completeCallback(
      new URL('https://biblia.example/auth/callback?code=ok-code'),
    );

    expect(result.session.accessToken).toBe('sk-or-v1-ok');
    expect(result.pendingRequest).toBeUndefined();
  });
});
