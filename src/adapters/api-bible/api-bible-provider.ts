import { getBookById, isUsfmBookId } from '../../domain/bible/books';
import {
  API_BIBLE_NTLH_RAW_ID,
  evaluateApiBibleLicense,
} from '../../domain/bible/helpers';
import type {
  BibleBook,
  BibleLanguage,
  BibleProvider,
  Passage,
  Translation,
  TranslationId,
  TranslationScope,
  UsfmBookId,
  Verse,
} from '../../domain/bible/types';
import { AppError, isAppError } from '../../domain/shared/app-error';

const DEFAULT_PROXY_BASE_URL = '/api/bible';

interface ProxyTranslationItem {
  readonly id?: string;
  readonly name?: string;
  readonly shortName?: string;
  readonly language?: string;
  readonly scope?: string;
  readonly bookCount?: number;
  readonly copyright?: string;
}

interface ProxyTranslationsResponse {
  readonly configured?: boolean;
  readonly translations?: readonly ProxyTranslationItem[];
}

interface ProxyBooksResponse {
  readonly books?: ReadonlyArray<{
    readonly id?: string;
    readonly name?: string;
    readonly testament?: 'AT' | 'NT';
    readonly canon?: 'proto' | 'deutero';
    readonly chapters?: number;
  }>;
}

interface ProxyChapterResponse {
  readonly verses?: ReadonlyArray<{
    readonly number?: number;
    readonly text?: string;
  }>;
  readonly copyright?: string;
}

interface CachedTranslationMeta {
  readonly name: string;
  readonly language: BibleLanguage;
  readonly attribution: string;
}

const KNOWN_TRANSLATION_META: Readonly<Record<string, { readonly name: string; readonly language: BibleLanguage }>> = {
  [API_BIBLE_NTLH_RAW_ID]: {
    name: 'Nova Tradução na Linguagem de Hoje',
    language: 'pt',
  },
  'd63894c8d9a7a503-01': {
    name: 'Bíblia Livre para Todos',
    language: 'pt',
  },
  '75a75f8742d7f40f-01': {
    name: 'Tradução Brasileira',
    language: 'pt',
  },
  '90799bb5b996fddc-01': {
    name: 'Tradução para Todos os Povos',
    language: 'pt',
  },
};

function isAbortError(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) {
    return true;
  }
  return error instanceof Error && error.name === 'AbortError';
}

function mapHttpError(status: number): AppError {
  if (status === 404) {
    return new AppError({
      code: 'NOT_FOUND',
      message: 'Este capítulo não está disponível nesta tradução.',
      retryable: false,
    });
  }
  if (status === 429) {
    return new AppError({
      code: 'RATE_LIMITED',
      message: 'Muitas buscas seguidas agora. Aguarde um instante e tente novamente.',
      retryable: true,
    });
  }
  return new AppError({
    code: 'UNAVAILABLE',
    message: 'A fonte bíblica está temporariamente indisponível. Tente novamente em instantes.',
    retryable: true,
  });
}

function isBibleLanguage(value: unknown): value is BibleLanguage {
  return value === 'pt' || value === 'es' || value === 'en';
}

function isTranslationScope(value: unknown): value is TranslationScope {
  return value === 'full' || value === 'nt-only' || value === 'with-deutero' || value === 'partial';
}

export interface ApiBibleProviderOptions {
  readonly baseUrl?: string;
  readonly fetchImpl?: typeof fetch;
  readonly languageParam?: string;
}

export function createApiBibleProvider(options: ApiBibleProviderOptions = {}): BibleProvider {
  const baseUrl = (options.baseUrl ?? DEFAULT_PROXY_BASE_URL).replace(/\/+$/, '');
  const fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
  const languageParam = options.languageParam?.trim() || undefined;
  const metaCache = new Map<string, CachedTranslationMeta>();

  async function fetchJson<T>(
    url: string,
    signal?: AbortSignal,
    networkErrorMessage = 'Não foi possível carregar este capítulo. Verifique sua conexão e tente novamente.',
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetchImpl(url, { signal });
    } catch (error) {
      if (isAbortError(error, signal)) {
        throw error;
      }
      throw new AppError({
        code: 'NETWORK',
        message: networkErrorMessage,
        retryable: true,
        cause: error,
      });
    }

    if (!response.ok) {
      throw mapHttpError(response.status);
    }

    try {
      return (await response.json()) as T;
    } catch (error) {
      if (isAbortError(error, signal)) {
        throw error;
      }
      throw new AppError({
        code: 'PARSE_ERROR',
        message: 'Não foi possível ler o texto recebido. Tente novamente ou escolha outra tradução.',
        retryable: false,
        cause: error,
      });
    }
  }

  return {
    source: 'api-bible',

    async listTranslations(signal?: AbortSignal): Promise<readonly Translation[]> {
      const url = languageParam
        ? `${baseUrl}/translations?lang=${encodeURIComponent(languageParam)}`
        : `${baseUrl}/translations`;
      const payload = await fetchJson<ProxyTranslationsResponse>(
        url,
        signal,
        'Não foi possível carregar a lista de traduções. Verifique sua conexão e tente novamente.',
      );

      if (!payload || typeof payload !== 'object' || payload.configured === false) {
        return [];
      }

      const entries = payload.translations;
      if (!Array.isArray(entries)) {
        throw new AppError({
          code: 'PARSE_ERROR',
          message: 'Não foi possível carregar a lista de traduções agora.',
          retryable: true,
        });
      }

      const translations: Translation[] = [];
      for (const entry of entries) {
        const rawId = typeof entry?.id === 'string' ? entry.id.trim() : '';
        if (!rawId || !/^[A-Za-z0-9-]+$/.test(rawId)) {
          continue;
        }
        if (!isBibleLanguage(entry.language)) {
          continue;
        }

        const evaluation = evaluateApiBibleLicense(entry.copyright);
        if (!evaluation.eligible || !evaluation.label) {
          continue;
        }

        const attribution = entry.copyright!.trim();
        const name =
          typeof entry.name === 'string' && entry.name.trim()
            ? entry.name.trim()
            : KNOWN_TRANSLATION_META[rawId]?.name ?? rawId;
        const shortName =
          typeof entry.shortName === 'string' && entry.shortName.trim()
            ? entry.shortName.trim()
            : rawId.toUpperCase();
        const scope: TranslationScope = isTranslationScope(entry.scope) ? entry.scope : 'full';
        const bookCount =
          typeof entry.bookCount === 'number' && Number.isInteger(entry.bookCount) && entry.bookCount >= 1
            ? entry.bookCount
            : scope === 'nt-only'
              ? 27
              : 66;

        metaCache.set(rawId, {
          name,
          language: entry.language,
          attribution,
        });

        translations.push({
          id: `api-bible:${rawId}` as TranslationId,
          source: 'api-bible',
          rawId,
          language: entry.language,
          name,
          shortName,
          scope,
          bookCount,
          license: evaluation.label,
          requiresAttribution: true,
          attribution,
        });
      }

      translations.sort((a, b) => {
        if (a.rawId === API_BIBLE_NTLH_RAW_ID && b.rawId !== API_BIBLE_NTLH_RAW_ID) {
          return -1;
        }
        if (b.rawId === API_BIBLE_NTLH_RAW_ID && a.rawId !== API_BIBLE_NTLH_RAW_ID) {
          return 1;
        }
        return 0;
      });

      return translations;
    },

    async getBooks(rawTranslationId: string, signal?: AbortSignal): Promise<readonly BibleBook[]> {
      const normalizedId = rawTranslationId.trim();
      if (!/^[A-Za-z0-9-]+$/.test(normalizedId)) {
        throw new AppError({
          code: 'NOT_FOUND',
          message: 'Não foi possível encontrar os livros desta tradução.',
          retryable: false,
        });
      }

      const url = `${baseUrl}/books?bibleId=${encodeURIComponent(normalizedId)}`;
      const payload = await fetchJson<ProxyBooksResponse>(
        url,
        signal,
        'Não foi possível carregar os livros desta tradução. Verifique sua conexão e tente novamente.',
      );

      if (!Array.isArray(payload?.books)) {
        throw new AppError({
          code: 'PARSE_ERROR',
          message: 'Não foi possível ler a lista de livros desta tradução.',
          retryable: false,
        });
      }

      const books: BibleBook[] = [];
      for (const entry of payload.books) {
        const rawBookId = typeof entry?.id === 'string' ? entry.id.trim().toUpperCase() : '';
        if (!isUsfmBookId(rawBookId)) {
          continue;
        }
        const canonical = getBookById(rawBookId);
        if (!canonical) {
          continue;
        }
        const chapters =
          typeof entry.chapters === 'number' && Number.isInteger(entry.chapters) && entry.chapters >= 1
            ? entry.chapters
            : canonical.chapters;

        books.push({
          id: canonical.id,
          name: canonical.name,
          testament: canonical.testament,
          canon: canonical.canon,
          chapters,
        });
      }

      if (books.length === 0) {
        throw new AppError({
          code: 'UNAVAILABLE',
          message: 'Não foi possível carregar os livros desta tradução agora.',
          retryable: true,
        });
      }

      return books;
    },

    async getChapter(
      rawTranslationId: string,
      bookId: UsfmBookId,
      chapter: number,
      signal?: AbortSignal,
    ): Promise<Passage> {
      const normalizedId = rawTranslationId.trim();
      const url =
        `${baseUrl}/chapter?bibleId=${encodeURIComponent(normalizedId)}` +
        `&bookId=${encodeURIComponent(bookId)}&chapter=${chapter}`;

      let payload: ProxyChapterResponse;
      try {
        payload = await fetchJson<ProxyChapterResponse>(url, signal);
      } catch (error) {
        if (isAbortError(error, signal) || isAppError(error)) {
          throw error;
        }
        throw new AppError({
          code: 'NETWORK',
          message: 'Não foi possível carregar este capítulo. Verifique sua conexão e tente novamente.',
          retryable: true,
          cause: error,
        });
      }

      if (!Array.isArray(payload?.verses)) {
        throw new AppError({
          code: 'PARSE_ERROR',
          message: 'Não foi possível ler os versículos deste capítulo. Tente novamente.',
          retryable: false,
        });
      }

      const verses: Verse[] = [];
      for (const entry of payload.verses) {
        if (
          typeof entry?.number !== 'number' ||
          !Number.isInteger(entry.number) ||
          entry.number < 1 ||
          typeof entry?.text !== 'string'
        ) {
          continue;
        }
        const cleaned = entry.text.replace(/\s+/g, ' ').trim();
        if (!cleaned) {
          continue;
        }
        verses.push({ number: entry.number, text: cleaned });
      }

      if (verses.length === 0) {
        throw new AppError({
          code: 'PARSE_ERROR',
          message: 'Este capítulo não retornou versículos disponíveis.',
          retryable: false,
        });
      }

      const cached = metaCache.get(normalizedId);
      const attribution =
        (typeof payload.copyright === 'string' && payload.copyright.trim()) ||
        cached?.attribution ||
        '';
      const licenseCheck = evaluateApiBibleLicense(attribution);
      if (!licenseCheck.eligible) {
        throw new AppError({
          code: 'UNAVAILABLE',
          message: 'Este capítulo não possui atribuição de licença válida para exibição.',
          retryable: false,
        });
      }

      const canonicalBook = getBookById(bookId);
      const bookName = canonicalBook?.name ?? bookId;
      const known = KNOWN_TRANSLATION_META[normalizedId];
      const translationName = cached?.name ?? known?.name ?? normalizedId;
      const language = cached?.language ?? known?.language ?? 'pt';

      return {
        translationId: `api-bible:${normalizedId}` as TranslationId,
        translationName,
        language,
        bookId,
        bookName,
        chapter,
        verses,
        scope: { kind: 'chapter' },
        referenceLabel: `${bookName} ${chapter}`,
        attribution,
      };
    },
  };
}
