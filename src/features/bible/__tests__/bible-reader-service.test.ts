import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BibleProvider, Passage } from '../../../domain/bible/types';
import { LAST_READING_KEY } from '../../../domain/shared/storage-port';
import type { LastReadingRecord, StoragePort } from '../../../domain/shared/storage-port';
import {
  createBibleReaderService,
  DEFAULT_READING_TARGET,
  LOAD_CHAPTER_MEASURE,
} from '../bible-reader-service';

function createMemoryStorage(): StoragePort {
  const map = new Map<string, unknown>();
  return {
    isMemoryFallback: false,
    get: <T>(key: string) => (map.has(key) ? (map.get(key) as T) : null),
    set: <T>(key: string, value: T) => {
      map.set(key, value);
    },
    remove: (key: string) => {
      map.delete(key);
    },
  };
}

const samplePassage: Passage = {
  translationId: 'bible-api:blivre',
  translationName: 'Bíblia Livre',
  language: 'pt',
  bookId: 'JHN',
  bookName: 'João',
  chapter: 1,
  scope: { kind: 'chapter' },
  referenceLabel: 'João 1',
  verses: [{ number: 1, text: 'No princípio era o Verbo.' }],
};

describe('createBibleReaderService', () => {
  beforeEach(() => {
    performance.clearMarks?.();
    performance.clearMeasures?.();
  });

  it('usa bible-api:blivre em JHN 1 quando não há histórico ou quando registro é inválido', () => {
    const storage = createMemoryStorage();
    const service = createBibleReaderService({ storage, providers: {} });

    expect(service.getInitialTarget()).toEqual(DEFAULT_READING_TARGET);

    const invalidCases: unknown[] = [
      null,
      'corrupted',
      { version: 2, translationId: 'bible-api:blivre', bookId: 'JHN', chapter: 1, updatedAt: '2026-12-21T12:00:00.000Z' },
      { version: 1, translationId: 'bad-id', bookId: 'JHN', chapter: 1, updatedAt: '2026-12-21T12:00:00.000Z' },
      { version: 1, translationId: 'bible-api:blivre', bookId: 'INVALID', chapter: 1, updatedAt: '2026-12-21T12:00:00.000Z' },
      { version: 1, translationId: 'bible-api:blivre', bookId: 'JHN', chapter: 0, updatedAt: '2026-12-21T12:00:00.000Z' },
      { version: 1, translationId: 'bible-api:blivre', bookId: 'JHN', chapter: 1 },
      { version: 1, translationId: 'bible-api:blivre', bookId: 'JHN', chapter: 1, updatedAt: '' },
    ];

    for (const invalid of invalidCases) {
      storage.set(LAST_READING_KEY, invalid);
      expect(service.getInitialTarget()).toEqual(DEFAULT_READING_TARGET);
    }
  });

  it('restaura last-reading válido do storage', () => {
    const storage = createMemoryStorage();
    const saved: LastReadingRecord = {
      version: 1,
      translationId: 'helloao:por_blj',
      bookId: 'PSA',
      chapter: 23,
      updatedAt: '2026-12-21T12:00:00.000Z',
    };
    storage.set(LAST_READING_KEY, saved);

    const service = createBibleReaderService({ storage, providers: {} });
    expect(service.getInitialTarget()).toEqual({
      translationId: 'helloao:por_blj',
      bookId: 'PSA',
      chapter: 23,
    });
  });

  it('mede bible:load-chapter e persiste last-reading ao carregar com sucesso', async () => {
    const storage = createMemoryStorage();
    const getChapter = vi.fn().mockResolvedValue(samplePassage);
    const provider: BibleProvider = {
      source: 'bible-api',
      listTranslations: vi.fn(),
      getBooks: vi.fn(),
      getChapter,
    };

    const service = createBibleReaderService({
      storage,
      providers: { 'bible-api': provider },
    });

    const passage = await service.loadChapter(DEFAULT_READING_TARGET);
    expect(passage).toEqual(samplePassage);
    expect(getChapter).toHaveBeenCalledWith('blivre', 'JHN', 1, undefined);

    const stored = storage.get<LastReadingRecord>(LAST_READING_KEY);
    expect(stored).toMatchObject({
      version: 1,
      translationId: 'bible-api:blivre',
      bookId: 'JHN',
      chapter: 1,
    });
    expect(typeof stored?.updatedAt).toBe('string');

    const measures = performance.getEntriesByName(LOAD_CHAPTER_MEASURE);
    expect(measures.length).toBeGreaterThanOrEqual(1);
    expect(measures[measures.length - 1].duration).toBeGreaterThanOrEqual(0);
  });

  it('não registra medição nem salva last-reading se requisição foi abortada', async () => {
    const storage = createMemoryStorage();
    const controller = new AbortController();
    const provider: BibleProvider = {
      source: 'bible-api',
      listTranslations: vi.fn(),
      getBooks: vi.fn(),
      getChapter: vi.fn().mockImplementation(async () => {
        controller.abort();
        return samplePassage;
      }),
    };

    const service = createBibleReaderService({
      storage,
      providers: { 'bible-api': provider },
    });

    await expect(service.loadChapter(DEFAULT_READING_TARGET, controller.signal)).rejects.toThrow();
    expect(storage.get(LAST_READING_KEY)).toBeNull();
    expect(performance.getEntriesByName(LOAD_CHAPTER_MEASURE)).toHaveLength(0);
    expect(performance.getEntriesByType('mark')).toHaveLength(0);
  });

  it('limpa performance.mark quando getChapter rejeita', async () => {
    const storage = createMemoryStorage();
    const provider: BibleProvider = {
      source: 'bible-api',
      listTranslations: vi.fn(),
      getBooks: vi.fn(),
      getChapter: vi.fn().mockRejectedValue(new Error('network down')),
    };

    const service = createBibleReaderService({
      storage,
      providers: { 'bible-api': provider },
    });

    await expect(service.loadChapter(DEFAULT_READING_TARGET)).rejects.toThrow('network down');
    expect(performance.getEntriesByType('mark')).toHaveLength(0);
    expect(performance.getEntriesByName(LOAD_CHAPTER_MEASURE)).toHaveLength(0);
  });
});
