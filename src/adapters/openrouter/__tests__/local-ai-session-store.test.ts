import { describe, expect, it } from 'vitest';
import { createLocalStorageAdapter } from '../../local-storage/local-storage-adapter';
import { AI_SESSION_KEY, STORAGE_NAMESPACE } from '../../../domain/shared/storage-port';
import { createLocalAiSessionStore } from '../local-ai-session-store';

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

describe('createLocalAiSessionStore', () => {
  it('saves, loads and clears a valid session', () => {
    const backing = createMemoryStorage();
    const store = createLocalAiSessionStore(createLocalStorageAdapter(STORAGE_NAMESPACE, backing));

    expect(store.load()).toBeNull();

    const session = {
      version: 1 as const,
      provider: 'openrouter' as const,
      accessToken: 'sk-or-test-123',
      connectedAt: '2026-12-23T12:00:00.000Z',
    };
    store.save(session);
    expect(store.load()).toEqual(session);

    store.clear();
    expect(store.load()).toBeNull();
  });

  it('removes corrupted or outdated session payloads safely', () => {
    const backing = createMemoryStorage();
    backing.setItem(
      `${STORAGE_NAMESPACE}${AI_SESSION_KEY}`,
      JSON.stringify({ version: 2, provider: 'openrouter', accessToken: '' }),
    );
    const store = createLocalAiSessionStore(createLocalStorageAdapter(STORAGE_NAMESPACE, backing));

    expect(store.load()).toBeNull();
    expect(backing.getItem(`${STORAGE_NAMESPACE}${AI_SESSION_KEY}`)).toBeNull();
  });
});
