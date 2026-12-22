import { getBooksForScope } from '../../domain/bible/books';
import {
  evaluateTranslationLicense,
  parseTranslationId,
} from '../../domain/bible/helpers';
import type {
  BibleBook,
  BibleLanguage,
  BibleProvider,
  BibleSource,
  Translation,
  TranslationId,
} from '../../domain/bible/types';

export const MIN_TRANSLATION_BOOKS = 27;

export const LANGUAGE_GROUP_ORDER: readonly BibleLanguage[] = ['pt', 'es', 'en'];

export const LANGUAGE_LABELS: Readonly<Record<BibleLanguage, string>> = {
  pt: 'Português',
  es: 'Español',
  en: 'English',
};

export const SOURCE_LABELS: Readonly<Record<BibleSource, string>> = {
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
    scope: 'with-deutero',
    bookCount: 81,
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
  if (item.bookCount < MIN_TRANSLATION_BOOKS) {
    return null;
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
      if (item.source !== 'bible-api' && item.source !== 'helloao') {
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
  const { providers, seed = STATIC_TRANSLATIONS_SEED } = options;
  const eligibleSeed = seed
    .map(normalizeEligibleTranslation)
    .filter((item): item is Translation => item !== null);
  let cachedCatalog: readonly Translation[] = eligibleSeed;

  const findTranslation = (translationId: TranslationId): Translation | undefined =>
    cachedCatalog.find((item) => item.id === translationId) ??
    eligibleSeed.find((item) => item.id === translationId);

  return {
    getSeedTranslations(): readonly Translation[] {
      return eligibleSeed;
    },

    async loadCatalog(signal?: AbortSignal): Promise<readonly Translation[]> {
      const activeProviders = [providers['bible-api'], providers.helloao].filter(
        (provider): provider is BibleProvider => Boolean(provider),
      );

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
      for (const result of settled) {
        if (result.status === 'fulfilled') {
          remoteLists.push([...result.value]);
        }
      }

      if (remoteLists.length === 0) {
        return cachedCatalog;
      }

      cachedCatalog = mergeTranslations(eligibleSeed, remoteLists);
      return cachedCatalog;
    },

    async getBooksForTranslation(
      translationId: TranslationId,
      signal?: AbortSignal,
    ): Promise<readonly BibleBook[]> {
      if (signal?.aborted) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }

      const known = findTranslation(translationId);
      let source: BibleSource;
      let rawId: string;
      try {
        const parsed = parseTranslationId(translationId);
        source = parsed.source;
        rawId = parsed.rawId;
      } catch {
        return getBooksForScope(known?.scope ?? 'full');
      }

      const provider = providers[source];
      if (!provider) {
        return getBooksForScope(known?.scope ?? 'full');
      }

      try {
        const books = await provider.getBooks(rawId, signal);
        if (signal?.aborted) {
          throw new DOMException('The operation was aborted.', 'AbortError');
        }
        if (books.length > 0) {
          return books;
        }
        return getBooksForScope(known?.scope ?? 'full');
      } catch (error) {
        if (isAbortError(error, signal)) {
          throw error;
        }
        return getBooksForScope(known?.scope ?? 'full');
      }
    },
  };
}
