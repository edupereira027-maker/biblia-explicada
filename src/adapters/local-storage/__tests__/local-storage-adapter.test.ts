import { describe, expect, it } from 'vitest';
import { STORAGE_NAMESPACE } from '../../../domain/shared/storage-port';
import { createLocalStorageAdapter } from '../local-storage-adapter';

function createThrowingStorage(): Storage {
  return {
    get length() {
      return 0;
    },
    clear() {
      throw new DOMException('Blocked', 'SecurityError');
    },
    getItem() {
      throw new DOMException('Blocked', 'SecurityError');
    },
    key() {
      return null;
    },
    removeItem() {
      throw new DOMException('Blocked', 'SecurityError');
    },
    setItem() {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    },
  };
}

describe('createLocalStorageAdapter', () => {
  it('persiste e lê valores JSON sob o prefixo biblia_explicada:v1:', () => {
    window.localStorage.clear();
    const adapter = createLocalStorageAdapter();

    adapter.set('last-reading', { chapter: 3 });
    expect(adapter.isMemoryFallback).toBe(false);
    expect(window.localStorage.getItem(`${STORAGE_NAMESPACE}last-reading`)).toBe(
      JSON.stringify({ chapter: 3 }),
    );
    expect(adapter.get<{ chapter: number }>('last-reading')).toEqual({ chapter: 3 });

    adapter.remove('last-reading');
    expect(adapter.get('last-reading')).toBeNull();
  });

  it('retorna null quando JSON salvo está corrompido sem ativar fallback', () => {
    window.localStorage.clear();
    window.localStorage.setItem(`${STORAGE_NAMESPACE}last-reading`, '{invalid-json');
    const adapter = createLocalStorageAdapter();

    expect(adapter.get('last-reading')).toBeNull();
    expect(adapter.isMemoryFallback).toBe(false);
  });

  it('ativa fallback em memória quando localStorage lança SecurityError ou QuotaExceededError', () => {
    const adapter = createLocalStorageAdapter(STORAGE_NAMESPACE, createThrowingStorage());

    expect(adapter.get('last-reading')).toBeNull();
    expect(adapter.isMemoryFallback).toBe(true);

    adapter.set('last-reading', { chapter: 1 });
    expect(adapter.get<{ chapter: number }>('last-reading')).toEqual({ chapter: 1 });

    adapter.remove('last-reading');
    expect(adapter.get('last-reading')).toBeNull();
  });
});
