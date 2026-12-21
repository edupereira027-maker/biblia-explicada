import { describe, expect, it, vi } from 'vitest';
import type { BibleProvider, Translation } from '../../../domain/bible/types';
import {
  createBibleCatalogService,
  groupTranslationsByLanguage,
  STATIC_TRANSLATIONS_SEED,
} from '../bible-catalog-service';

function makeProvider(
  source: 'bible-api' | 'helloao',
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
        license: 'CC BY 4.0',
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
    expect(catalog.some((item) => item.id === 'helloao:eng_tiny')).toBe(false);
    expect(catalog.some((item) => item.id === 'helloao:eng_asv')).toBe(true);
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

  it('retorna livros filtrados por escopo como fallback quando getBooks falha', async () => {
    const service = createBibleCatalogService({
      providers: {
        'bible-api': makeProvider('bible-api', {
          getBooks: vi.fn().mockRejectedValue(new Error('boom')),
        }),
      },
    });

    const ntBooks = await service.getBooksForTranslation('bible-api:blt');
    expect(ntBooks).toHaveLength(27);
    expect(ntBooks[0].id).toBe('MAT');
  });
});
