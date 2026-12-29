import { describe, expect, it, vi } from 'vitest';
import { CANONICAL_BIBLE_BOOKS } from '../../../domain/bible/books';
import {
  API_BIBLE_LICENSE_LABEL,
  API_BIBLE_NTLH_TRANSLATION_ID,
  evaluateTranslationLicense,
} from '../../../domain/bible/helpers';
import type { BibleProvider, BibleSource, Translation, TranslationId } from '../../../domain/bible/types';
import { AppError } from '../../../domain/shared/app-error';
import {
  createBibleCatalogService,
  groupTranslationsByLanguage,
  STATIC_TRANSLATIONS_SEED,
} from '../bible-catalog-service';

function makeProvider(
  source: BibleSource,
  overrides: Partial<BibleProvider> = {},
): BibleProvider {
  return {
    source,
    listTranslations: vi.fn().mockResolvedValue([]),
    getBooks: vi.fn().mockResolvedValue([]),
    getChapter: vi.fn(),
    ...overrides,
  };
}

describe('bible-catalog-service', () => {
  it('fornece seed estático imediato com traduções PT, ES e EN (>= 27 livros)', () => {
    const service = createBibleCatalogService({ providers: {} });
    const seed = service.getSeedTranslations();

    expect(seed).toEqual(STATIC_TRANSLATIONS_SEED);
    expect(seed.every((item) => item.bookCount >= 27)).toBe(true);
    expect(
      seed.every((item) => evaluateTranslationLicense(item.license, item.licenseUrl).eligible),
    ).toBe(true);
    expect(seed.find((item) => item.id === 'bible-api:blivre')).toMatchObject({
      license: 'CC BY 3.0 BR',
      requiresAttribution: true,
    });
    expect(seed.find((item) => item.id === 'bible-api:blt')).toMatchObject({
      license: 'CC BY-SA 4.0',
      requiresAttribution: true,
    });
    expect(seed.find((item) => item.id === 'bible-api:bes')).toMatchObject({
      license: 'CC BY 4.0',
      requiresAttribution: true,
      attribution: '© 2018 AudioBiblia.org / Irma Flores',
    });
    expect(seed.find((item) => item.id === 'helloao:por_bsl')).toMatchObject({
      bookCount: 66,
      scope: 'full',
    });

    const groups = groupTranslationsByLanguage(seed);
    expect(groups.map((g) => g.label)).toEqual(['Português', 'Español', 'English']);
  });

  it('mescla catálogos remotos deduplicando por id e excluindo traduções com menos de 27 livros', async () => {
    const remoteBibleApi: Translation[] = [
      {
        id: 'bible-api:blivre',
        source: 'bible-api',
        rawId: 'blivre',
        language: 'pt',
        name: 'Bíblia Livre (atualizada)',
        shortName: 'BLivre',
        scope: 'full',
        bookCount: 66,
        license: 'CC BY 3.0 BR',
        requiresAttribution: true,
      },
      {
        id: 'bible-api:partial',
        source: 'bible-api',
        rawId: 'partial',
        language: 'en',
        name: 'Partial Book',
        shortName: 'PART',
        scope: 'nt-only',
        bookCount: 5,
        license: 'PD',
        requiresAttribution: false,
      },
      {
        id: 'bible-api:restricted',
        source: 'bible-api',
        rawId: 'restricted',
        language: 'en',
        name: 'Restricted Bible',
        shortName: 'RST',
        scope: 'full',
        bookCount: 66,
        license: 'CC BY-NC-ND 4.0',
        requiresAttribution: true,
      },
    ];

    const remoteHelloAo: Translation[] = [
      {
        id: 'helloao:eng_asv',
        source: 'helloao',
        rawId: 'eng_asv',
        language: 'en',
        name: 'American Standard Version',
        shortName: 'ASV',
        scope: 'full',
        bookCount: 66,
        license: 'Domínio público',
        requiresAttribution: false,
      },
      {
        id: 'helloao:eng_tiny',
        source: 'helloao',
        rawId: 'eng_tiny',
        language: 'en',
        name: 'Tiny Portion',
        shortName: 'TINY',
        scope: 'nt-only',
        bookCount: 3,
        license: 'PD',
        requiresAttribution: false,
      },
      {
        id: 'helloao:eng_unknown',
        source: 'helloao',
        rawId: 'eng_unknown',
        language: 'en',
        name: 'Unknown License',
        shortName: 'UNK',
        scope: 'full',
        bookCount: 66,
        license: 'Custom License',
        requiresAttribution: false,
      },
      {
        id: 'helloao:eng_spoofed_attr',
        source: 'helloao',
        rawId: 'eng_spoofed_attr',
        language: 'en',
        name: 'Spoofed Attribution Bible',
        shortName: 'SAB',
        scope: 'full',
        bookCount: 66,
        license: 'CC BY 4.0',
        requiresAttribution: false,
      },
    ];

    const service = createBibleCatalogService({
      providers: {
        'bible-api': makeProvider('bible-api', {
          listTranslations: vi.fn().mockResolvedValue(remoteBibleApi),
        }),
        helloao: makeProvider('helloao', {
          listTranslations: vi.fn().mockResolvedValue(remoteHelloAo),
        }),
      },
    });

    const catalog = await service.loadCatalog();
    const blivreEntries = catalog.filter((item) => item.id === 'bible-api:blivre');
    expect(blivreEntries).toHaveLength(1);
    expect(blivreEntries[0].name).toBe('Bíblia Livre (atualizada)');

    expect(catalog.some((item) => item.id === 'bible-api:partial')).toBe(false);
    expect(catalog.some((item) => item.id === 'bible-api:restricted')).toBe(false);
    expect(catalog.some((item) => item.id === 'helloao:eng_tiny')).toBe(false);
    expect(catalog.some((item) => item.id === 'helloao:eng_unknown')).toBe(false);
    expect(catalog.some((item) => item.id === 'helloao:eng_asv')).toBe(true);
    expect(catalog.find((item) => item.id === 'helloao:eng_spoofed_attr')).toMatchObject({
      license: 'CC BY 4.0',
      requiresAttribution: true,
      attribution: 'Spoofed Attribution Bible (CC BY 4.0)',
    });
  });

  it('mantém o seed e os dados da API saudável quando uma ou ambas as fontes falham', async () => {
    const partialService = createBibleCatalogService({
      providers: {
        'bible-api': makeProvider('bible-api', {
          listTranslations: vi.fn().mockRejectedValue(new Error('network down')),
        }),
        helloao: makeProvider('helloao', {
          listTranslations: vi.fn().mockResolvedValue([
            {
              id: 'helloao:spa_rvg',
              source: 'helloao',
              rawId: 'spa_rvg',
              language: 'es',
              name: 'Reina Valera Gómez',
              shortName: 'RVG',
              scope: 'full',
              bookCount: 66,
              license: 'PD',
              requiresAttribution: false,
            },
          ]),
        }),
      },
    });

    const merged = await partialService.loadCatalog();
    expect(merged.some((item) => item.id === 'bible-api:blivre')).toBe(true);
    expect(merged.some((item) => item.id === 'helloao:spa_rvg')).toBe(true);

    const allFailService = createBibleCatalogService({
      providers: {
        'bible-api': makeProvider('bible-api', {
          listTranslations: vi.fn().mockRejectedValue(new Error('offline')),
        }),
        helloao: makeProvider('helloao', {
          listTranslations: vi.fn().mockRejectedValue(new Error('offline')),
        }),
      },
    });

    const fallback = await allFailService.loadCatalog();
    expect(fallback).toEqual(STATIC_TRANSLATIONS_SEED);
  });

  it('propaga AppError sem fallback para cânon completo quando getBooks falha, retorna vazio ou tradução é desconhecida', async () => {
    const failingService = createBibleCatalogService({
      providers: {
        'bible-api': makeProvider('bible-api', {
          getBooks: vi.fn().mockRejectedValue(new Error('boom')),
        }),
      },
    });
    await expect(failingService.getBooksForTranslation('bible-api:blt')).rejects.toMatchObject({
      code: 'UNAVAILABLE',
      retryable: true,
    });

    const emptyService = createBibleCatalogService({
      providers: {
        helloao: makeProvider('helloao', {
          getBooks: vi.fn().mockResolvedValue([]),
        }),
      },
    });
    await expect(emptyService.getBooksForTranslation('helloao:por_bsl')).rejects.toMatchObject({
      code: 'UNAVAILABLE',
      retryable: true,
    });

    const missingProviderService = createBibleCatalogService({ providers: {} });
    await expect(
      missingProviderService.getBooksForTranslation('bible-api:blivre'),
    ).rejects.toMatchObject({
      code: 'UNAVAILABLE',
    });

    await expect(
      missingProviderService.getBooksForTranslation('invalid-id' as TranslationId),
    ).rejects.toBeInstanceOf(AppError);
    await expect(
      missingProviderService.getBooksForTranslation('invalid-id' as TranslationId),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });

    const notFoundService = createBibleCatalogService({
      providers: {
        'bible-api': makeProvider('bible-api', {
          getBooks: vi.fn().mockRejectedValue(
            new AppError({
              code: 'NOT_FOUND',
              message: 'Não foi possível encontrar os livros desta tradução.',
              retryable: false,
            }),
          ),
        }),
      },
    });
    await expect(
      notFoundService.getBooksForTranslation('bible-api:unknown'),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('preserva AbortError quando getBooksForTranslation é cancelado', async () => {
    const preAbortedController = new AbortController();
    preAbortedController.abort();
    const service = createBibleCatalogService({
      providers: {
        helloao: makeProvider('helloao', {
          getBooks: vi.fn(),
        }),
      },
    });
    await expect(
      service.getBooksForTranslation('helloao:por_bsl', preAbortedController.signal),
    ).rejects.toMatchObject({ name: 'AbortError' });

    const inFlightController = new AbortController();
    const abortError = new DOMException('Aborted', 'AbortError');
    const inFlightService = createBibleCatalogService({
      providers: {
        helloao: makeProvider('helloao', {
          getBooks: vi.fn().mockImplementation(async () => {
            inFlightController.abort();
            throw abortError;
          }),
        }),
      },
    });
    await expect(
      inFlightService.getBooksForTranslation('helloao:por_bsl', inFlightController.signal),
    ).rejects.toBe(abortError);
  });

  it('atualiza scope e bookCount no catálogo em cache a partir dos IDs USFM reais retornados por getBooksForTranslation', async () => {
    const partialBooks = CANONICAL_BIBLE_BOOKS.filter((b) => b.canon === 'proto').slice(0, 30);
    const service = createBibleCatalogService({
      providers: {
        helloao: makeProvider('helloao', {
          getBooks: vi.fn().mockResolvedValue(partialBooks),
        }),
      },
    });

    await service.getBooksForTranslation('helloao:por_bsl');
    const updatedCatalog = await service.loadCatalog();
    expect(updatedCatalog.find((item) => item.id === 'helloao:por_bsl')).toMatchObject({
      scope: 'partial',
      bookCount: 30,
    });
  });

  it('ordena NTLH primeiro em Português, seguido por outras traduções API.Bible e fontes abertas, excluindo api-bible sem copyright e local-pd (E05-REQ-07, E05-REQ-08)', async () => {
    const apiBibleEntries: Translation[] = [
      {
        id: 'api-bible:75a75f8742d7f40f-01',
        source: 'api-bible',
        rawId: '75a75f8742d7f40f-01',
        language: 'pt',
        name: 'Tradução Brasileira',
        shortName: 'TB',
        scope: 'full',
        bookCount: 66,
        license: API_BIBLE_LICENSE_LABEL,
        requiresAttribution: true,
        attribution: '© Sociedade Bíblica do Brasil (TB)',
      },
      {
        id: API_BIBLE_NTLH_TRANSLATION_ID,
        source: 'api-bible',
        rawId: 'acef2bc597c450a1-01',
        language: 'pt',
        name: 'Nova Tradução na Linguagem de Hoje',
        shortName: 'NTLH',
        scope: 'full',
        bookCount: 66,
        license: API_BIBLE_LICENSE_LABEL,
        requiresAttribution: true,
        attribution: '© Sociedade Bíblica do Brasil',
      },
      {
        id: 'api-bible:no-copyright',
        source: 'api-bible',
        rawId: 'no-copyright',
        language: 'pt',
        name: 'Sem Copyright',
        shortName: 'SC',
        scope: 'full',
        bookCount: 66,
        license: API_BIBLE_LICENSE_LABEL,
        requiresAttribution: true,
        attribution: '',
      },
      {
        id: 'local-pd:matos-soares',
        source: 'local-pd',
        rawId: 'matos-soares',
        language: 'pt',
        name: 'Bíblia Pe. Matos Soares (1956)',
        shortName: 'Matos Soares',
        scope: 'full',
        bookCount: 66,
        license: 'CC0-1.0',
        requiresAttribution: false,
      },
    ];

    const service = createBibleCatalogService({
      providers: {
        'api-bible': makeProvider('api-bible', {
          listTranslations: vi.fn().mockResolvedValue(apiBibleEntries),
        }),
        'bible-api': makeProvider('bible-api', {
          listTranslations: vi.fn().mockResolvedValue([]),
        }),
      },
    });

    const catalog = await service.loadCatalog();
    const ptItems = catalog.filter((item) => item.language === 'pt');

    expect(ptItems[0].id).toBe(API_BIBLE_NTLH_TRANSLATION_ID);
    expect(ptItems[1].id).toBe('api-bible:75a75f8742d7f40f-01');
    expect(ptItems[2].id).toBe('bible-api:blivre');
    expect(catalog.some((item) => item.id === 'api-bible:no-copyright')).toBe(false);
    expect(catalog.some((item) => item.id === 'local-pd:matos-soares')).toBe(false);

    // Sem API.Bible configurada (retorna vazio ou erro), mantém catálogo idêntico ao seed
    const unconfiguredService = createBibleCatalogService({
      providers: {
        'api-bible': makeProvider('api-bible', {
          listTranslations: vi.fn().mockRejectedValue(new Error('503')),
        }),
      },
    });
    expect(await unconfiguredService.loadCatalog()).toEqual(STATIC_TRANSLATIONS_SEED);
  });
});
