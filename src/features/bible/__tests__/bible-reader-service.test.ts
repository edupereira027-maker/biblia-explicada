import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BibleProvider, Passage, Translation } from '../../../domain/bible/types';
import { AppError } from '../../../domain/shared/app-error';
import {
  ACTIVE_TRANSLATION_KEY,
  LAST_READING_KEY,
  NTLH_PROMOTED_KEY,
} from '../../../domain/shared/storage-port';
import type { LastReadingRecord, StoragePort } from '../../../domain/shared/storage-port';
import {
  createBibleReaderService,
  DEFAULT_FALLBACK_TRANSLATION_ID,
  DEFAULT_NTLH_TRANSLATION_ID,
  DEFAULT_READING_TARGET,
  LOAD_CHAPTER_MEASURE,
  readActiveTranslation,
  reconcileActiveTranslationWithCatalog,
  saveActiveTranslation,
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

  it('promove padrão para NTLH uma única vez quando disponível, respeita escolhas manuais e volta a blivre se NTLH sumir (E05-REQ-09)', () => {
    const ntlhCatalog: Translation[] = [
      {
        id: DEFAULT_NTLH_TRANSLATION_ID,
        source: 'api-bible',
        rawId: 'acef2bc597c450a1-01',
        language: 'pt',
        name: 'Nova Tradução na Linguagem de Hoje',
        shortName: 'NTLH',
        scope: 'full',
        bookCount: 66,
        license: 'Licenciada via API.Bible',
        requiresAttribution: true,
        attribution: '© Sociedade Bíblica do Brasil',
      },
    ];
    const openOnlyCatalog: Translation[] = [
      {
        id: DEFAULT_FALLBACK_TRANSLATION_ID,
        source: 'bible-api',
        rawId: 'blivre',
        language: 'pt',
        name: 'Bíblia Livre',
        shortName: 'BLivre',
        scope: 'full',
        bookCount: 66,
        license: 'CC BY 3.0 BR',
        requiresAttribution: true,
        attribution: 'Bíblia Livre',
      },
    ];

    // 1. NTLH indisponível: mantém blivre e NÃO grava ntlh-promoted
    const storageNoNtlh = createMemoryStorage();
    expect(
      reconcileActiveTranslationWithCatalog(
        storageNoNtlh,
        DEFAULT_FALLBACK_TRANSLATION_ID,
        openOnlyCatalog,
      ),
    ).toEqual({
      translationId: DEFAULT_FALLBACK_TRANSLATION_ID,
      promoted: false,
      fellBack: false,
    });
    expect(storageNoNtlh.get(NTLH_PROMOTED_KEY)).toBeNull();

    // 2. Aparelho novo / blivre salvo sem flag + NTLH disponível: promove 1x e grava flag
    const storagePromote = createMemoryStorage();
    expect(
      reconcileActiveTranslationWithCatalog(
        storagePromote,
        DEFAULT_FALLBACK_TRANSLATION_ID,
        ntlhCatalog,
      ),
    ).toEqual({
      translationId: DEFAULT_NTLH_TRANSLATION_ID,
      promoted: true,
      fellBack: false,
    });
    expect(storagePromote.get(NTLH_PROMOTED_KEY)).toBe(true);
    expect(storagePromote.get(ACTIVE_TRANSLATION_KEY)).toBe(DEFAULT_NTLH_TRANSLATION_ID);

    // 3. Após promoção, se usuário escolher blivre manualmente, NÃO promove novamente
    saveActiveTranslation(storagePromote, DEFAULT_FALLBACK_TRANSLATION_ID);
    expect(
      reconcileActiveTranslationWithCatalog(
        storagePromote,
        DEFAULT_FALLBACK_TRANSLATION_ID,
        ntlhCatalog,
      ),
    ).toEqual({
      translationId: DEFAULT_FALLBACK_TRANSLATION_ID,
      promoted: false,
      fellBack: false,
    });

    // 4. Tradução manual não-blivre preservada mesmo sem flag
    const storageCustom = createMemoryStorage();
    expect(
      reconcileActiveTranslationWithCatalog(storageCustom, 'bible-api:web', ntlhCatalog),
    ).toEqual({
      translationId: 'bible-api:web',
      promoted: false,
      fellBack: false,
    });

    // 5. Se estava em NTLH e API_BIBLE_KEY é removida: volta silenciosamente a blivre e persiste o fallback
    saveActiveTranslation(storagePromote, DEFAULT_NTLH_TRANSLATION_ID);
    expect(
      reconcileActiveTranslationWithCatalog(
        storagePromote,
        DEFAULT_NTLH_TRANSLATION_ID,
        openOnlyCatalog,
      ),
    ).toEqual({
      translationId: DEFAULT_FALLBACK_TRANSLATION_ID,
      promoted: false,
      fellBack: true,
    });
    expect(storagePromote.get(ACTIVE_TRANSLATION_KEY)).toBe(DEFAULT_FALLBACK_TRANSLATION_ID);

    // 6. readActiveTranslation / saveActiveTranslation persistem local-pd:matos-soares (E05-REQ-15)
    saveActiveTranslation(storageCustom, 'local-pd:matos-soares');
    expect(readActiveTranslation(storageCustom)).toBe('local-pd:matos-soares');
    expect(
      reconcileActiveTranslationWithCatalog(storageCustom, 'local-pd:matos-soares', ntlhCatalog),
    ).toEqual({
      translationId: 'local-pd:matos-soares',
      promoted: false,
      fellBack: false,
    });
  });

  it('migra tradução legada salva para NTLH quando allowLegacyTranslations=false mesmo com ntlh-promoted=true', () => {
    const ntlhCatalog: Translation[] = [
      {
        id: DEFAULT_NTLH_TRANSLATION_ID,
        source: 'api-bible',
        rawId: 'acef2bc597c450a1-01',
        language: 'pt',
        name: 'Nova Tradução na Linguagem de Hoje',
        shortName: 'NTLH',
        scope: 'full',
        bookCount: 66,
        license: 'Licenciada via API.Bible',
        requiresAttribution: true,
        attribution: '© Sociedade Bíblica do Brasil',
      },
    ];

    const storageBlivre = createMemoryStorage();
    storageBlivre.set(NTLH_PROMOTED_KEY, true);
    expect(
      reconcileActiveTranslationWithCatalog(
        storageBlivre,
        DEFAULT_FALLBACK_TRANSLATION_ID,
        ntlhCatalog,
        { allowLegacyTranslations: false },
      ),
    ).toEqual({
      translationId: DEFAULT_NTLH_TRANSLATION_ID,
      promoted: true,
      fellBack: false,
    });
    expect(storageBlivre.get(ACTIVE_TRANSLATION_KEY)).toBe(DEFAULT_NTLH_TRANSLATION_ID);

    const storageHelloAo = createMemoryStorage();
    expect(
      reconcileActiveTranslationWithCatalog(
        storageHelloAo,
        'helloao:por_blj',
        ntlhCatalog,
        { allowLegacyTranslations: false },
      ),
    ).toEqual({
      translationId: DEFAULT_NTLH_TRANSLATION_ID,
      promoted: true,
      fellBack: false,
    });
    expect(storageHelloAo.get(ACTIVE_TRANSLATION_KEY)).toBe(DEFAULT_NTLH_TRANSLATION_ID);
  });

  it('faz fallback silencioso em background para bible-api:blivre quando api-bible falha em livro protocanônico', async () => {
    const storage = createMemoryStorage();
    const fallbackPassage: Passage = {
      translationId: DEFAULT_FALLBACK_TRANSLATION_ID,
      translationName: 'Bíblia Livre',
      language: 'pt',
      bookId: 'JHN',
      bookName: 'João',
      chapter: 1,
      verses: [{ number: 1, text: 'No princípio era o Verbo.' }],
      scope: { kind: 'chapter' },
      referenceLabel: 'João 1',
    };

    const apiBibleProvider: BibleProvider = {
      source: 'api-bible',
      listTranslations: vi.fn(),
      getBooks: vi.fn(),
      getChapter: vi.fn().mockRejectedValue(
        new AppError({
          code: 'UNAVAILABLE',
          message: 'API.Bible indisponível',
          retryable: true,
        }),
      ),
    };
    const bibleApiProvider: BibleProvider = {
      source: 'bible-api',
      listTranslations: vi.fn(),
      getBooks: vi.fn(),
      getChapter: vi.fn().mockResolvedValue(fallbackPassage),
    };

    const service = createBibleReaderService({
      storage,
      providers: {
        'api-bible': apiBibleProvider,
        'bible-api': bibleApiProvider,
      },
    });

    const result = await service.loadChapter({
      translationId: DEFAULT_NTLH_TRANSLATION_ID,
      bookId: 'JHN',
      chapter: 1,
    });

    expect(result).toEqual(fallbackPassage);
    expect(bibleApiProvider.getChapter).toHaveBeenCalledWith('blivre', 'JHN', 1, undefined);
    // Preserva a preferência de tradução original do usuário no LAST_READING_KEY
    expect(storage.get<LastReadingRecord>(LAST_READING_KEY)).toMatchObject({
      translationId: DEFAULT_NTLH_TRANSLATION_ID,
      bookId: 'JHN',
      chapter: 1,
    });
  });
});
