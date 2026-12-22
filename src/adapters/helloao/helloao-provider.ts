import { getBookById, isUsfmBookId } from '../../domain/bible/books';
import {
  evaluateTranslationLicense,
  sanitizeLicenseUrl,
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
import { AppError } from '../../domain/shared/app-error';

const HELLOAO_BASE_URL = 'https://bible.helloao.org/api';
const MIN_BOOKS_THRESHOLD = 27;

const LANGUAGE_MAP: Readonly<Record<string, BibleLanguage>> = {
  por: 'pt',
  spa: 'es',
  eng: 'en',
};

interface HelloAoLicenseObject {
  attribution?: string;
  commercialUse?: string;
  derivatives?: string;
  copyleft?: boolean;
  publicDomain?: boolean;
}

interface HelloAoTranslationEntry {
  id?: string;
  name?: string;
  englishName?: string;
  shortName?: string;
  language?: string;
  numberOfBooks?: number;
  license?: string | HelloAoLicenseObject;
  licenseUrl?: string;
}

interface HelloAoTranslationsResponse {
  translations?: HelloAoTranslationEntry[];
}

interface HelloAoBookEntry {
  id?: string;
  name?: string;
  numberOfChapters?: number;
}

interface HelloAoBooksResponse {
  books?: HelloAoBookEntry[];
}

type HelloAoContentItem =
  | string
  | {
      text?: string;
      noteId?: number;
      lineBreak?: boolean;
    };

interface HelloAoChapterNode {
  type?: string;
  number?: number;
  content?: HelloAoContentItem[];
}

interface HelloAoChapterResponse {
  translation?: {
    id?: string;
    name?: string;
    shortName?: string;
    language?: string;
  };
  chapter?: {
    number?: number;
    content?: HelloAoChapterNode[];
  };
}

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

function resolveScope(bookCount: number): TranslationScope {
  if (bookCount > 66) {
    return 'with-deutero';
  }
  if (bookCount === 66) {
    return 'full';
  }
  if (bookCount === 27) {
    return 'nt-only';
  }
  return 'partial';
}

function normalizeHelloAoLicense(license?: string | HelloAoLicenseObject): string | undefined {
  if (typeof license === 'string') {
    const trimmed = license.trim();
    return trimmed || undefined;
  }
  if (!license || typeof license !== 'object') {
    return undefined;
  }
  if (license.commercialUse === 'not-allowed' || license.derivatives === 'not-allowed') {
    return 'Restrictive (NC/ND)';
  }
  if (
    license.commercialUse !== 'allowed' ||
    license.derivatives !== 'allowed' ||
    typeof license.copyleft !== 'boolean'
  ) {
    return undefined;
  }
  if (license.publicDomain === true) {
    return 'Public Domain';
  }
  if (license.attribution === 'not-required' && !license.copyleft) {
    return 'CC0';
  }
  if (license.attribution === 'required' && license.copyleft) {
    return 'CC BY-SA';
  }
  if (license.attribution === 'required' && !license.copyleft) {
    return 'CC BY';
  }
  return undefined;
}

function extractVerseText(items: readonly HelloAoContentItem[]): string {
  const parts: string[] = [];
  for (const item of items) {
    if (typeof item === 'string') {
      parts.push(item);
      continue;
    }
    if (!item || typeof item !== 'object') {
      continue;
    }
    if (typeof item.text === 'string') {
      parts.push(item.text);
    } else if (item.lineBreak) {
      parts.push(' ');
    }
  }
  return parts
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

export interface HelloAoProviderOptions {
  readonly baseUrl?: string;
  readonly fetchImpl?: typeof fetch;
}

export function createHelloAoProvider(options: HelloAoProviderOptions = {}): BibleProvider {
  const baseUrl = options.baseUrl ?? HELLOAO_BASE_URL;
  const fetchImpl = options.fetchImpl ?? fetch;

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
    source: 'helloao',

    async listTranslations(signal?: AbortSignal): Promise<readonly Translation[]> {
      const payload = await fetchJson<HelloAoTranslationsResponse>(
        `${baseUrl}/available_translations.json`,
        signal,
        'Não foi possível carregar a lista de traduções. Verifique sua conexão e tente novamente.',
      );
      if (!Array.isArray(payload?.translations)) {
        throw new AppError({
          code: 'PARSE_ERROR',
          message: 'Não foi possível carregar a lista de traduções agora.',
          retryable: true,
        });
      }

      const translations: Translation[] = [];
      for (const entry of payload.translations) {
        const rawId = typeof entry.id === 'string' ? entry.id.trim() : '';
        const language = LANGUAGE_MAP[(entry.language ?? '').toLowerCase()];
        const bookCount = typeof entry.numberOfBooks === 'number' ? entry.numberOfBooks : 0;

        const safeLicenseUrl = sanitizeLicenseUrl(entry.licenseUrl);
        const rawLicense = normalizeHelloAoLicense(entry.license);
        const evaluation = evaluateTranslationLicense(rawLicense, safeLicenseUrl);

        if (!rawId || !language || !evaluation.eligible || !evaluation.label || bookCount < MIN_BOOKS_THRESHOLD) {
          continue;
        }

        const name =
          typeof entry.name === 'string' && entry.name.trim()
            ? entry.name.trim()
            : typeof entry.englishName === 'string' && entry.englishName.trim()
              ? entry.englishName.trim()
              : rawId;

        const shortName =
          typeof entry.shortName === 'string' && entry.shortName.trim()
            ? entry.shortName.trim()
            : rawId.toUpperCase();

        translations.push({
          id: `helloao:${rawId}` as TranslationId,
          source: 'helloao',
          rawId,
          language,
          name,
          shortName,
          scope: resolveScope(bookCount),
          bookCount,
          license: evaluation.label,
          licenseUrl: safeLicenseUrl,
          requiresAttribution: evaluation.requiresAttribution,
          attribution: evaluation.requiresAttribution
            ? `${name} (${evaluation.label})`
            : undefined,
        });
      }

      return translations;
    },

    async getBooks(rawTranslationId: string, signal?: AbortSignal): Promise<readonly BibleBook[]> {
      const payload = await fetchJson<HelloAoBooksResponse>(
        `${baseUrl}/${encodeURIComponent(rawTranslationId)}/books.json`,
        signal,
        'Não foi possível carregar a lista de livros desta tradução. Verifique sua conexão e tente novamente.',
      );
      if (!Array.isArray(payload?.books)) {
        throw new AppError({
          code: 'PARSE_ERROR',
          message: 'Não foi possível carregar a lista de livros desta tradução.',
          retryable: false,
        });
      }

      const books: BibleBook[] = [];
      for (const entry of payload.books) {
        if (!isUsfmBookId(entry?.id)) {
          continue;
        }
        const canonical = getBookById(entry.id);
        if (!canonical) {
          continue;
        }
        const chapters =
          typeof entry.numberOfChapters === 'number' && entry.numberOfChapters >= 1
            ? entry.numberOfChapters
            : canonical.chapters;
        books.push({
          ...canonical,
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
      const payload = await fetchJson<HelloAoChapterResponse>(
        `${baseUrl}/${encodeURIComponent(rawTranslationId)}/${bookId}/${chapter}.json`,
        signal,
      );

      const content = payload?.chapter?.content;
      if (!Array.isArray(content)) {
        throw new AppError({
          code: 'PARSE_ERROR',
          message: 'Não foi possível ler os versículos deste capítulo. Tente novamente.',
          retryable: false,
        });
      }

      const verses: Verse[] = [];
      for (const node of content) {
        if (node?.type !== 'verse' || typeof node.number !== 'number') {
          continue;
        }
        const text = extractVerseText(Array.isArray(node.content) ? node.content : []);
        if (!text) {
          continue;
        }
        verses.push({ number: node.number, text });
      }

      if (verses.length === 0) {
        throw new AppError({
          code: 'PARSE_ERROR',
          message: 'Este capítulo não retornou versículos disponíveis.',
          retryable: false,
        });
      }

      const canonicalBook = getBookById(bookId);
      const bookName = canonicalBook?.name ?? bookId;
      const language = LANGUAGE_MAP[(payload.translation?.language ?? '').toLowerCase()] ?? 'pt';
      const translationName =
        typeof payload.translation?.name === 'string' && payload.translation.name.trim()
          ? payload.translation.name.trim()
          : typeof payload.translation?.shortName === 'string' && payload.translation.shortName.trim()
            ? payload.translation.shortName.trim()
            : rawTranslationId;

      return {
        translationId: `helloao:${rawTranslationId}` as TranslationId,
        translationName,
        language,
        bookId,
        bookName,
        chapter,
        verses,
        scope: { kind: 'chapter' },
        referenceLabel: `${bookName} ${chapter}`,
      };
    },
  };
}
