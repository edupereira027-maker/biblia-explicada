import { STORAGE_NAMESPACE } from '../../domain/shared/storage-port';
import type { StoragePort } from '../../domain/shared/storage-port';

export function createLocalStorageAdapter(
  prefix: string = STORAGE_NAMESPACE,
  injectedStorage?: Storage,
): StoragePort {
  const memory = new Map<string, string>();
  let fallback = false;

  const resolveStorage = (): Storage | null => {
    if (fallback) {
      return null;
    }
    if (injectedStorage) {
      return injectedStorage;
    }
    try {
      return globalThis.localStorage ?? null;
    } catch {
      fallback = true;
      return null;
    }
  };

  const fullKey = (key: string): string => `${prefix}${key}`;

  return {
    get isMemoryFallback(): boolean {
      return fallback;
    },

    get<T>(key: string): T | null {
      const storageKey = fullKey(key);
      const storage = resolveStorage();
      let raw: string | null = null;

      if (storage) {
        try {
          raw = storage.getItem(storageKey);
        } catch {
          fallback = true;
          raw = memory.get(storageKey) ?? null;
        }
      } else {
        raw = memory.get(storageKey) ?? null;
      }

      if (raw === null) {
        return null;
      }

      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    },

    set<T>(key: string, value: T): void {
      const storageKey = fullKey(key);
      const serialized = JSON.stringify(value);
      const storage = resolveStorage();

      if (storage) {
        try {
          storage.setItem(storageKey, serialized);
          return;
        } catch {
          fallback = true;
        }
      }

      memory.set(storageKey, serialized);
    },

    remove(key: string): void {
      const storageKey = fullKey(key);
      const storage = resolveStorage();

      if (storage) {
        try {
          storage.removeItem(storageKey);
          return;
        } catch {
          fallback = true;
        }
      }

      memory.delete(storageKey);
    },
  };
}
