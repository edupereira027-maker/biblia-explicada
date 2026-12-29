import {
  API_BIBLE_NTLH_TRANSLATION_ID,
  deriveTranslationScope,
  evaluateApiBibleLicense,
  evaluateTranslationLicense,
  isValidTranslationId,
  parseTranslationId,
} from '../../domain/bible/helpers';
import type {
  BibleBook,
  BibleLanguage,
  BibleProvider,
  BibleSource,
  Translation,
  TranslationId,
  TranslationScope,
} from '../../domain/bible/types';
import { AppError, isAppError } from '../../domain/shared/app-error';

export const MIN_TRANSLATION_BOOKS = 27;

export const LANGUAGE_GROUP_ORDER: readonly BibleLanguage[] = ['pt', 'es', 'en'];

export const LANGUAGE_LABELS: Readonly<Record<BibleLanguage, string>> = {
  pt: 'Português',
  es: 'Español',
  en: 'English',
};

export const SOURCE_LABELS: Readonly<Record<BibleSource, string>> = {
  'api-bible': 'API.Bible',
  'bible-api': 'Bible-API.com',
  helloao: 'helloao.org',
  'local-pd': 'Domínio público local',
};

export const STATIC_TRANSLATIONS_SEED: readonly Translation[] = [
  // Português
  {
    id: 'bible-api:blivre',
    source: 'bible-api',
    rawId: 'blivre',
    language: 'pt',
    name: 'Bíblia Livre',
    shortName: 'BLivre',
    scope: 'full',
    bookCount: 66,
    license: 'CC BY 3.0 BR',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/br/',
    requiresAttribution: true,
    attribution: 'Bíblia Livre (CC BY 3.0 BR)',
  },
  {
    id: 'bible-api:arc1911',
    source: 'bible-api',
    rawId: 'arc1911',
    language: 'pt',
    name: 'Almeida Revista e Corrigida 1911',
    shortName: 'ARC 1911',
    scope: 'full',
    bookCount: 66,
    license: 'Domínio público',
    requiresAttribution: false,
  },
  {
    id: 'bible-api:blt',
    source: 'bible-api',
    rawId: 'blt',
    language: 'pt',
    name: 'Bíblia Livre para Todos (NT)',
    shortName: 'BLT',
    scope: 'nt-only',
    bookCount: 27,
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    requiresAttribution: true,
    attribution: 'Bíblia Livre para Todos (NT) (CC BY-SA 4.0)',
  },
  {
    id: 'helloao:por_blj',
    source: 'helloao',
    rawId: 'por_blj',
    language: 'pt',
    name: 'Bíblia Livre JFA',
    shortName: 'BLJ',
    scope: 'full',
    bookCount: 66,
    license: 'CC BY',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=porbr2018',
    requiresAttribution: true,
    attribution: 'Bíblia Livre JFA (CC BY)',
  },
  {
    id: 'helloao:por_bsl',
    source: 'helloao',
    rawId: 'por_bsl',
    language: 'pt',
    name: 'Bíblia Sagrada Livre',
    shortName: 'BSL',
    scope: 'full',
    bookCount: 66,
    license: 'Domínio público',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=porbrbsl',
    requiresAttribution: false,
  },

  // Español
  {
    id: 'bible-api:rv1909',
    source: 'bible-api',
    rawId: 'rv1909',
    language: 'es',
    name: 'Reina-Valera 1909',
    shortName: 'RV1909',
    scope: 'full',
    bookCount: 66,
    license: 'Domínio público',
    requiresAttribution: false,
  },
  {
    id: 'bible-api:bes',
    source: 'bible-api',
    rawId: 'bes',
    language: 'es',
    name: 'La Biblia en Español Sencillo',
    shortName: 'BES',
    scope: 'full',
    bookCount: 66,
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    requiresAttribution: true,
    attribution: '© 2018 AudioBiblia.org / Irma Flores',
  },
  {
    id: 'helloao:spa_r09',
    source: 'helloao',
    rawId: 'spa_r09',
    language: 'es',
    name: 'Reina-Valera 1909',
    shortName: 'RV1909',
    scope: 'full',
    bookCount: 66,
    license: 'Domínio público',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=spaRV1909',
    requiresAttribution: false,
  },
  {
    id: 'helloao:spa_pdt',
    source: 'helloao',
    rawId: 'spa_pdt',
    language: 'es',
    name: 'Palabra de Dios para Todos',
    shortName: 'PDT',
    scope: 'full',
    bookCount: 66,
    license: 'CC BY',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=spapddpt',
    requiresAttribution: true,
    attribution: 'Palabra de Dios para Todos (CC BY)',
  },

  // English
  {
    id: 'bible-api:web',
    source: 'bible-api',
    rawId: 'web',
    language: 'en',
    name: 'World English Bible',
    shortName: 'WEB',
    scope: 'full',
    bookCount: 66,
    license: 'Domínio público',
    requiresAttribution: false,
  },
  {
    id: 'bible-api:kjv',
    source: 'bible-api',
    rawId: 'kjv',
    language: 'en',
    name: 'King James Version',
    shortName: 'KJV',
    scope: 'full',
    bookCount: 66,
    license: 'Domínio público',
    requiresAttribution: false,
  },
  {
    id: 'helloao:BSB',
    source: 'helloao',
    rawId: 'BSB',
    language: 'en',
    name: 'Berean Standard Bible',
    shortName: 'BSB',
    scope: 'full',
    bookCount: 66,
    license: 'Domínio público',
    licenseUrl: 'https://berean.bible/',
    requiresAttribution: false,
  },
  {
    id: 'helloao:ENGWEBP',
    source: 'helloao',
    rawId: 'ENGWEBP',
    language: 'en',
    name: 'World English Bible (Protestant)',
    shortName: 'WEB',
    scope: 'full',
    bookCount: 66,
    license: 'Domínio público',
    licenseUrl: 'https://ebible.org/Scriptures/details.php?id=engwebp',
    requiresAttribution: false,
  },
];

function normalizeEligibleTranslation(item: Translation): Translation | null {
  if (!isValidTranslationId(item.id) || parseTranslationId(item.id).source !== item.source) {
    return null;
  }
  if (item.source === 'local-pd') {
    if (item.bookCount < 1) {
      return null;
    }
    const evaluation = evaluateTranslationLicense(item.license, item.licenseUrl);
    if (!evaluation.eligible || !evaluation.label) {
      return null;
    }
    const requiresAttribution = evaluation.requiresAttribution;
    const preservedAttribution = item.attribution?.trim() || undefined;
    return {
      ...item,
      license: evaluation.label,
      requiresAttribution,
      attribution: requiresAttribution
        ? preservedAttribution || `${item.name} (${evaluation.label})`
        : preservedAttribution,
    };
  }
  if (item.bookCount < MIN_TRANSLATION_BOOKS) {
    return null;
  }
  if (item.source === 'api-bible') {
    const evaluation = evaluateApiBibleLicense(item.attribution);
    if (!evaluation.eligible || !evaluation.label || !item.attribution?.trim()) {
      return null;
    }
    return {
      ...item,
      license: evaluation.label,
      requiresAttribution: true,
      attribution: item.attribution.trim(),
    };
  }
  const evaluation = evaluateTranslationLicense(item.license, item.licenseUrl);
  if (!evaluation.eligible || !evaluation.label) {
    return null;
  }
  const requiresAttribution = evaluation.requiresAttribution;
  return {
    ...item,
    license: evaluation.label,
    requiresAttribution,
    attribution: requiresAttribution
      ? item.attribution?.trim() || `${item.name} (${evaluation.label})`
      : undefined,
  };
}

function getPortuguesePriorityRank(item: Translation): number {
  if (item.id === API_BIBLE_NTLH_TRANSLATION_ID) {
    return 0;
  }
  if (item.source === 'api-bible') {
    return 1;
  }
  if (item.source === 'local-pd') {
    return 3;
  }
  return 2;
}

export interface TranslationLanguageGroup {
  readonly language: BibleLanguage;
  readonly label: string;
  readonly items: readonly Translation[];
}

export function groupTranslationsByLanguage(
  translations: readonly Translation[],
): readonly TranslationLanguageGroup[] {
  const byLanguage = new Map<BibleLanguage, Translation[]>();
  for (const lang of LANGUAGE_GROUP_ORDER) {
    byLanguage.set(lang, []);
  }

  for (const item of translations) {
    const normalized = normalizeEligibleTranslation(item);
    if (!normalized) {
      continue;
    }
    const bucket = byLanguage.get(normalized.language);
    if (bucket) {
      bucket.push(normalized);
    }
  }

  const groups: TranslationLanguageGroup[] = [];
  for (const language of LANGUAGE_GROUP_ORDER) {
    const items = byLanguage.get(language) ?? [];
    if (items.length > 0) {
      groups.push({
        language,
        label: LANGUAGE_LABELS[language],
        items,
      });
    }
  }

  return groups;
}

export function mergeTranslations(
  seed: readonly Translation[],
  remoteLists: readonly (readonly Translation[])[],
): readonly Translation[] {
  const byId = new Map<TranslationId, Translation>();

  for (const item of seed) {
    const normalized = normalizeEligibleTranslation(item);
    if (normalized) {
      byId.set(normalized.id, normalized);
    }
  }

  for (const list of remoteLists) {
    for (const item of list) {
      if (
        item.source !== 'api-bible' &&
        item.source !== 'bible-api' &&
        item.source !== 'helloao' &&
        item.source !== 'local-pd'
      ) {
        continue;
      }
      const normalized = normalizeEligibleTranslation(item);
      if (!normalized) {
        continue;
      }
      byId.set(normalized.id, normalized);
    }
  }

  const merged = Array.from(byId.values());
  const langRank = new Map<BibleLanguage, number>(
    LANGUAGE_GROUP_ORDER.map((lang, index) => [lang, index]),
  );

  merged.sort((a, b) => {
    const langDiff = (langRank.get(a.language) ?? 99) - (langRank.get(b.language) ?? 99);
    if (langDiff !== 0) {
      return langDiff;
    }
    if (a.language === 'pt' && b.language === 'pt') {
      return getPortuguesePriorityRank(a) - getPortuguesePriorityRank(b);
    }
    return 0;
  });

  return merged;
}

function isAbortError(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) {
    return true;
  }
  return error instanceof Error && error.name === 'AbortError';
}

export interface BibleCatalogServiceOptions {
  readonly providers: Partial<Record<BibleSource, BibleProvider>>;
  readonly seed?: readonly Translation[];
  readonly enableLegacyTranslations?: boolean;
}

export interface BibleCatalogService {
  getSeedTranslations(): readonly Translation[];
  loadCatalog(signal?: AbortSignal): Promise<readonly Translation[]>;
  getBooksForTranslation(
    translationId: TranslationId,
    signal?: AbortSignal,
  ): Promise<readonly BibleBook[]>;
}

export function createBibleCatalogService(
  options: BibleCatalogServiceOptions,
): BibleCatalogService {
  const {
    providers,
    seed = STATIC_TRANSLATIONS_SEED,
    enableLegacyTranslations = true,
  } = options;
  const eligibleSeed = seed
    .map(normalizeEligibleTranslation)
    .filter((item): item is Translation => item !== null);
  const fallbackSeed = enableLegacyTranslations
    ? eligibleSeed
    : eligibleSeed.filter((item) => item.id === 'bible-api:blivre');
  let cachedCatalog: readonly Translation[] = fallbackSeed;
  const derivedByTranslationId = new Map<
    TranslationId,
    { readonly scope: TranslationScope; readonly bookCount: number }
  >();

  return {
    getSeedTranslations(): readonly Translation[] {
      return fallbackSeed;
    },

    async loadCatalog(signal?: AbortSignal): Promise<readonly Translation[]> {
      const activeProviders = (
        enableLegacyTranslations
          ? [
              providers['api-bible'],
              providers['bible-api'],
              providers.helloao,
              providers['local-pd'],
            ]
          : [providers['api-bible'], providers['local-pd']]
      ).filter((provider): provider is BibleProvider => Boolean(provider));

      if (activeProviders.length === 0) {
        return cachedCatalog;
      }

      const settled = await Promise.allSettled(
        activeProviders.map((provider) => provider.listTranslations(signal)),
      );

      if (signal?.aborted) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }

      const remoteLists: Translation[][] = [];
      let apiBibleList: Translation[] = [];
      let localPdList: Translation[] = [];
      for (let i = 0; i < settled.length; i += 1) {
        const result = settled[i];
        const provider = activeProviders[i];
        if (result.status === 'fulfilled') {
          const filtered = result.value.filter((item) => item.source === provider.source);
          remoteLists.push(filtered);
          if (provider.source === 'api-bible') {
            apiBibleList = filtered;
          } else if (provider.source === 'local-pd') {
            localPdList = filtered;
          }
        }
      }

      if (remoteLists.length === 0) {
        return cachedCatalog;
      }

      let mergedCatalog: readonly Translation[];
      if (enableLegacyTranslations) {
        mergedCatalog = mergeTranslations(eligibleSeed, remoteLists);
      } else {
        const eligibleApiBible = apiBibleList.filter(
          (item) => normalizeEligibleTranslation(item) !== null,
        );
        mergedCatalog =
          eligibleApiBible.length > 0
            ? mergeTranslations([], [eligibleApiBible, localPdList])
            : mergeTranslations(fallbackSeed, [localPdList]);
      }

      cachedCatalog = mergedCatalog.map((item) => {
        const derived = derivedByTranslationId.get(item.id);
        return derived ? { ...item, ...derived } : item;
      });
      return cachedCatalog;
    },

    async getBooksForTranslation(
      translationId: TranslationId,
      signal?: AbortSignal,
    ): Promise<readonly BibleBook[]> {
      if (signal?.aborted) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }

      let source: BibleSource;
      let rawId: string;
      try {
        const parsed = parseTranslationId(translationId);
        source = parsed.source;
        rawId = parsed.rawId;
      } catch (error) {
        throw new AppError({
          code: 'NOT_FOUND',
          message: 'Não foi possível identificar os livros desta tradução.',
          retryable: false,
          cause: error,
        });
      }

      const provider = providers[source];
      if (!provider) {
        throw new AppError({
          code: 'UNAVAILABLE',
          message: 'Esta fonte bíblica não está disponível agora.',
          retryable: false,
        });
      }

      try {
        const books = await provider.getBooks(rawId, signal);
        if (signal?.aborted) {
          throw new DOMException('The operation was aborted.', 'AbortError');
        }
        if (books.length === 0) {
          throw new AppError({
            code: 'UNAVAILABLE',
            message: 'Não foi possível carregar os livros desta tradução agora.',
            retryable: true,
          });
        }
        const derivedScope = deriveTranslationScope(books);
        derivedByTranslationId.set(translationId, {
          scope: derivedScope,
          bookCount: books.length,
        });
        const matchIndex = cachedCatalog.findIndex((item) => item.id === translationId);
        if (matchIndex !== -1) {
          const current = cachedCatalog[matchIndex];
          if (current.scope !== derivedScope || current.bookCount !== books.length) {
            const updated = [...cachedCatalog];
            updated[matchIndex] = {
              ...current,
              scope: derivedScope,
              bookCount: books.length,
            };
            cachedCatalog = updated;
          }
        }
        return books;
      } catch (error) {
        if (isAbortError(error, signal) || isAppError(error)) {
          throw error;
        }
        throw new AppError({
          code: 'UNAVAILABLE',
          message: 'Não foi possível carregar os livros desta tradução. Tente novamente.',
          retryable: true,
          cause: error,
        });
      }
    },
  };
}
