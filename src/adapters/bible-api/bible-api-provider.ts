import { getBookById, getBooksForScope } from '../../domain/bible/books';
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
import { AppError, isAppError } from '../../domain/shared/app-error';

const BIBLE_API_BASE_URL = 'https://bible-api.com/data';

const NT_ONLY_IDS = new Set(['blt', 'tftp']);

const LANGUAGE_MAP: Readonly<Record<string, BibleLanguage>> = {
  por: 'pt',
  pt: 'pt',
  spa: 'es',
  es: 'es',
  eng: 'en',
  en: 'en',
};

const KNOWN_LANGUAGE_BY_ID: Readonly<Record<string, BibleLanguage>> = {
  arc1911: 'pt',
  bdl: 'pt',
  blivre: 'pt',
  blt: 'pt',
  bpm: 'pt',
  onbv: 'pt',
  tftp: 'pt',
  bes: 'es',
  pddpt: 'es',
  rv1909: 'es',
  vbl: 'es',
  asv: 'en',
  bsb: 'en',
  bbe: 'en',
  darby: 'en',
  dra: 'en',
  kjv: 'en',
  web: 'en',
  'oeb-cw': 'en',
  webbe: 'en',
  'oeb-us': 'en',
};

const KNOWN_SHORT_NAMES: Readonly<Record<string, string>> = {
  blivre: 'BLivre',
  arc1911: 'ARC 1911',
  bdl: 'BDL',
  blt: 'BLT',
  bpm: 'BPM',
  onbv: 'ONBV',
  tftp: 'TFTP',
  rv1909: 'RV1909',
  bes: 'BES',
  pddpt: 'PDDPT',
  vbl: 'VBL',
  kjv: 'KJV',
  web: 'WEB',
  asv: 'ASV',
  bsb: 'BSB',
  bbe: 'BBE',
  darby: 'Darby',
  dra: 'DRA',
  'oeb-cw': 'OEB-CW',
  'oeb-us': 'OEB-US',
  webbe: 'WEBBE',
};

interface BibleApiCatalogEntry {
  identifier?: string;
  name?: string;
  language?: string;
  language_code?: string;
  license?: string;
  url?: string;
}

interface BibleApiCatalogResponse {
  translations?: BibleApiCatalogEntry[];
}

interface BibleApiVersePayload {
  verse?: number;
  text?: string;
}

interface BibleApiChapterResponse {
  translation?: {
    identifier?: string;
    name?: string;
    language_code?: string;
  };
  verses?: BibleApiVersePayload[];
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

function resolveScope(rawId: string): TranslationScope {
  return NT_ONLY_IDS.has(rawId.toLowerCase()) ? 'nt-only' : 'full';
}

function formatShortName(rawId: string): string {
  return KNOWN_SHORT_NAMES[rawId.toLowerCase()] ?? rawId.toUpperCase();
}

function parseBibleApiLicense(rawLicense?: string): {
  licenseUrl?: string;
  attribution?: string;
} {
  if (typeof rawLicense !== 'string') {
    return {};
  }
  const trimmed = rawLicense.trim();
  if (!trimmed) {
    return {};
  }
  const semicolonIndex = trimmed.indexOf(';');
  const head = semicolonIndex >= 0 ? trimmed.slice(0, semicolonIndex).trim() : trimmed;
  const attribution =
    semicolonIndex >= 0 ? trimmed.slice(semicolonIndex + 1).trim() || undefined : undefined;
  const urlMatch = /\(([^()]+)\)/.exec(head);
  const licenseUrl = urlMatch ? sanitizeLicenseUrl(urlMatch[1]) : undefined;
  return { licenseUrl, attribution };
}

export interface BibleApiProviderOptions {
  readonly baseUrl?: string;
  readonly fetchImpl?: typeof fetch;
}

export function createBibleApiProvider(options: BibleApiProviderOptions = {}): BibleProvider {
  const baseUrl = options.baseUrl ?? BIBLE_API_BASE_URL;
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
    source: 'bible-api',

    async listTranslations(signal?: AbortSignal): Promise<readonly Translation[]> {
      const data = await fetchJson<BibleApiCatalogResponse | BibleApiCatalogEntry[]>(
        baseUrl,
        signal,
        'Não foi possível carregar a lista de traduções. Verifique sua conexão e tente novamente.',
      );
      const entries = Array.isArray(data) ? data : data.translations;
      if (!Array.isArray(entries)) {
        throw new AppError({
          code: 'PARSE_ERROR',
          message: 'Não foi possível carregar a lista de traduções agora.',
          retryable: true,
        });
      }

      const translations: Translation[] = [];
      for (const entry of entries) {
        const rawId = typeof entry.identifier === 'string' ? entry.identifier.trim() : '';
        if (!rawId) {
          continue;
        }
        const langKey = (entry.language_code ?? '').toLowerCase();
        const language = LANGUAGE_MAP[langKey] ?? KNOWN_LANGUAGE_BY_ID[rawId.toLowerCase()];
        if (!language) {
          continue;
        }
        const { licenseUrl, attribution } = parseBibleApiLicense(entry.license);
        const evaluation = evaluateTranslationLicense(entry.license, licenseUrl);
        if (!evaluation.eligible || !evaluation.label) {
          continue;
        }
        const scope = resolveScope(rawId);
        const name =
          typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : rawId;
        translations.push({
          id: `bible-api:${rawId}` as TranslationId,
          source: 'bible-api',
          rawId,
          language,
          name,
          shortName: formatShortName(rawId),
          scope,
          bookCount: scope === 'nt-only' ? 27 : 66,
          license: evaluation.label,
          licenseUrl,
          requiresAttribution: evaluation.requiresAttribution,
          attribution: evaluation.requiresAttribution
            ? (attribution ?? `${name} (${evaluation.label})`)
            : undefined,
        });
      }

      return translations;
    },

    async getBooks(rawTranslationId: string, signal?: AbortSignal): Promise<readonly BibleBook[]> {
      if (signal?.aborted) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }
      const normalizedId = rawTranslationId.trim().toLowerCase();
      if (!Object.prototype.hasOwnProperty.call(KNOWN_LANGUAGE_BY_ID, normalizedId)) {
        throw new AppError({
          code: 'NOT_FOUND',
          message: 'Não foi possível encontrar os livros desta tradução.',
          retryable: false,
        });
      }
      return getBooksForScope(resolveScope(normalizedId));
    },

    async getChapter(
      rawTranslationId: string,
      bookId: UsfmBookId,
      chapter: number,
      signal?: AbortSignal,
    ): Promise<Passage> {
      const url = `${baseUrl}/${encodeURIComponent(rawTranslationId)}/${bookId}/${chapter}`;
      let payload: BibleApiChapterResponse;
      try {
        payload = await fetchJson<BibleApiChapterResponse>(url, signal);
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

      const rawVerses = payload?.verses;
      if (!Array.isArray(rawVerses)) {
        throw new AppError({
          code: 'PARSE_ERROR',
          message: 'Não foi possível ler os versículos deste capítulo. Tente novamente.',
          retryable: false,
        });
      }

      const verses: Verse[] = [];
      for (const entry of rawVerses) {
        if (typeof entry?.verse !== 'number' || typeof entry?.text !== 'string') {
          continue;
        }
        const cleaned = entry.text.replace(/\s+/g, ' ').trim();
        if (!cleaned) {
          continue;
        }
        verses.push({ number: entry.verse, text: cleaned });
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
      const languageCode = (payload.translation?.language_code ?? '').toLowerCase();
      const language =
        LANGUAGE_MAP[languageCode] ?? KNOWN_LANGUAGE_BY_ID[rawTranslationId.toLowerCase()] ?? 'pt';
      const translationName =
        typeof payload.translation?.name === 'string' && payload.translation.name.trim()
          ? payload.translation.name.trim()
          : formatShortName(rawTranslationId);

      return {
        translationId: `bible-api:${rawTranslationId}` as TranslationId,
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
