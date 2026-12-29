import { CANONICAL_BIBLE_BOOKS, getBookById, isUsfmBookId } from '../../domain/bible/books';
import { evaluateTranslationLicense } from '../../domain/bible/helpers';
import type {
  BibleBook,
  BibleProvider,
  Passage,
  Translation,
  UsfmBookId,
  Verse,
} from '../../domain/bible/types';
import { AppError } from '../../domain/shared/app-error';

export const MATOS_SOARES_RAW_ID = 'matos-soares';
export const MATOS_SOARES_TRANSLATION_ID = 'local-pd:matos-soares' as const;
export const MATOS_SOARES_TRANSLATION_NAME = 'Bíblia Pe. Matos Soares (1956)';
export const MATOS_SOARES_LICENSE = 'CC0-1.0';
export const MATOS_SOARES_LICENSE_URL = 'https://creativecommons.org/publicdomain/zero/1.0/';
export const MATOS_SOARES_ATTRIBUTION =
  'Bíblia Sagrada — Tradução Pe. Matos Soares (Domínio público / CC0, via bibliacatolica/biblia, ortografia AO90)';

export const LOCAL_PD_DEUTERO_BOOK_IDS: readonly UsfmBookId[] = [
  'TOB',
  'JDT',
  'WIS',
  'SIR',
  'BAR',
  '1MA',
  '2MA',
];

const LOCAL_PD_BOOK_ID_SET: ReadonlySet<UsfmBookId> = new Set(LOCAL_PD_DEUTERO_BOOK_IDS);

interface LocalPdBookAsset {
  readonly version: 1;
  readonly translationId: typeof MATOS_SOARES_TRANSLATION_ID;
  readonly translationName: string;
  readonly language: 'pt';
  readonly license: string;
  readonly attribution: string;
  readonly bookId: UsfmBookId;
  readonly bookName: string;
  readonly chapters: Readonly<Record<string, readonly Verse[]>>;
}

function isAbortError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return true;
  }
  return error instanceof Error && error.name === 'AbortError';
}

function parseBookAsset(value: unknown, expectedBookId: UsfmBookId): LocalPdBookAsset | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  const candidate = value as Record<string, unknown>;

  if (candidate.version !== 1) {
    return null;
  }
  if (candidate.translationId !== MATOS_SOARES_TRANSLATION_ID) {
    return null;
  }
  if (typeof candidate.translationName !== 'string' || candidate.translationName.trim().length === 0) {
    return null;
  }
  if (candidate.language !== 'pt') {
    return null;
  }
  if (
    typeof candidate.license !== 'string' ||
    candidate.license.trim().length === 0 ||
    !evaluateTranslationLicense(candidate.license).eligible
  ) {
    return null;
  }
  if (typeof candidate.attribution !== 'string' || candidate.attribution.trim().length === 0) {
    return null;
  }
  if (candidate.bookId !== expectedBookId) {
    return null;
  }
  if (typeof candidate.bookName !== 'string' || candidate.bookName.trim().length === 0) {
    return null;
  }

  const rawChapters = candidate.chapters;
  if (!rawChapters || typeof rawChapters !== 'object' || Array.isArray(rawChapters)) {
    return null;
  }

  const chapterEntries = Object.entries(rawChapters as Record<string, unknown>);
  if (chapterEntries.length === 0) {
    return null;
  }

  const normalizedChapters: Record<string, readonly Verse[]> = {};

  for (const [chapterKey, rawVerses] of chapterEntries) {
    if (!/^[1-9]\d*$/.test(chapterKey)) {
      return null;
    }
    if (!Array.isArray(rawVerses) || rawVerses.length === 0) {
      return null;
    }

    const seenNumbers = new Set<number>();
    const validatedVerses: Verse[] = [];

    for (const rawVerse of rawVerses) {
      if (!rawVerse || typeof rawVerse !== 'object' || Array.isArray(rawVerse)) {
        return null;
      }
      const verseCandidate = rawVerse as Record<string, unknown>;
      const num = verseCandidate.number;
      const text = verseCandidate.text;

      if (typeof num !== 'number' || !Number.isInteger(num) || num < 1) {
        return null;
      }
      if (seenNumbers.has(num)) {
        return null;
      }
      if (typeof text !== 'string' || text.trim().length === 0) {
        return null;
      }

      seenNumbers.add(num);
      validatedVerses.push({
        number: num,
        text: text.trim(),
      });
    }

    validatedVerses.sort((a, b) => a.number - b.number);
    normalizedChapters[chapterKey] = validatedVerses;
  }

  return {
    version: 1,
    translationId: MATOS_SOARES_TRANSLATION_ID,
    translationName: candidate.translationName.trim(),
    language: 'pt',
    license: candidate.license.trim(),
    attribution: candidate.attribution.trim(),
    bookId: expectedBookId,
    bookName: candidate.bookName.trim(),
    chapters: normalizedChapters,
  };
}

export interface LocalPdBibleProviderOptions {
  readonly basePath?: string;
  readonly fetchImpl?: typeof fetch;
}

export class LocalPdBibleProvider implements BibleProvider {
  readonly source = 'local-pd' as const;

  private readonly basePath: string;
  private readonly fetchImpl: typeof fetch;
  private readonly cache = new Map<UsfmBookId, LocalPdBookAsset>();
  private readonly inFlight = new Map<UsfmBookId, Promise<LocalPdBookAsset>>();

  constructor(options: LocalPdBibleProviderOptions = {}) {
    this.basePath = (options.basePath ?? '/pd-bible/pt').replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
  }

  hasBook(bookId: UsfmBookId): boolean {
    return LOCAL_PD_BOOK_ID_SET.has(bookId);
  }

  clearCache(): void {
    this.cache.clear();
  }

  async listTranslations(signal?: AbortSignal): Promise<readonly Translation[]> {
    if (signal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }

    const translation: Translation = {
      id: MATOS_SOARES_TRANSLATION_ID,
      source: 'local-pd',
      rawId: MATOS_SOARES_RAW_ID,
      language: 'pt',
      name: MATOS_SOARES_TRANSLATION_NAME,
      shortName: 'Matos Soares (PD)',
      scope: 'partial',
      bookCount: LOCAL_PD_DEUTERO_BOOK_IDS.length,
      license: MATOS_SOARES_LICENSE,
      licenseUrl: MATOS_SOARES_LICENSE_URL,
      requiresAttribution: false,
      attribution: MATOS_SOARES_ATTRIBUTION,
    };

    return [translation];
  }

  async getBooks(rawTranslationId: string, signal?: AbortSignal): Promise<readonly BibleBook[]> {
    if (signal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }

    if (rawTranslationId !== MATOS_SOARES_RAW_ID) {
      throw new AppError({
        code: 'NOT_FOUND',
        message: `Tradução local em domínio público não encontrada: "${rawTranslationId}".`,
        retryable: false,
      });
    }

    return CANONICAL_BIBLE_BOOKS.filter((book) => LOCAL_PD_BOOK_ID_SET.has(book.id));
  }

  async getChapter(
    rawTranslationId: string,
    bookId: UsfmBookId,
    chapter: number,
    signal?: AbortSignal,
  ): Promise<Passage> {
    if (signal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }

    if (rawTranslationId !== MATOS_SOARES_RAW_ID) {
      throw new AppError({
        code: 'NOT_FOUND',
        message: `Tradução local em domínio público não encontrada: "${rawTranslationId}".`,
        retryable: false,
      });
    }

    if (!isUsfmBookId(bookId) || !LOCAL_PD_BOOK_ID_SET.has(bookId)) {
      throw new AppError({
        code: 'NOT_FOUND',
        message: `O livro "${bookId}" não faz parte do acervo deuterocanônico local.`,
        retryable: false,
      });
    }

    if (!Number.isInteger(chapter) || chapter < 1) {
      throw new AppError({
        code: 'PARSE_ERROR',
        message: `Capítulo inválido: ${chapter}.`,
        retryable: false,
      });
    }

    const asset = await this.loadBookAsset(bookId, signal);
    const verses = asset.chapters[String(chapter)];

    if (!verses || verses.length === 0) {
      throw new AppError({
        code: 'NOT_FOUND',
        message: `O capítulo ${chapter} de ${asset.bookName} não foi encontrado no acervo local.`,
        retryable: false,
      });
    }

    const canonicalName = getBookById(bookId)?.name ?? asset.bookName;

    return {
      translationId: MATOS_SOARES_TRANSLATION_ID,
      translationName: asset.translationName || MATOS_SOARES_TRANSLATION_NAME,
      language: 'pt',
      bookId,
      bookName: canonicalName,
      chapter,
      verses,
      scope: { kind: 'chapter' },
      referenceLabel: `${canonicalName} ${chapter}`,
      attribution: asset.attribution || MATOS_SOARES_ATTRIBUTION,
    };
  }

  private async loadBookAsset(bookId: UsfmBookId, signal?: AbortSignal): Promise<LocalPdBookAsset> {
    if (signal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }

    const cached = this.cache.get(bookId);
    if (cached) {
      return cached;
    }

    let pending = this.inFlight.get(bookId);
    if (!pending) {
      pending = this.fetchBookAsset(bookId).finally(() => {
        this.inFlight.delete(bookId);
      });
      this.inFlight.set(bookId, pending);
    }

    const asset = await pending;
    if (signal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }
    return asset;
  }

  private async fetchBookAsset(bookId: UsfmBookId): Promise<LocalPdBookAsset> {
    const url = `${this.basePath}/${bookId}.json`;
    let response: Response;

    try {
      response = await this.fetchImpl(url);
    } catch (error) {
      if (isAbortError(error)) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }
      throw new AppError({
        code: 'NETWORK',
        message: `Não foi possível carregar o acervo local para ${bookId}.`,
        retryable: true,
        cause: error,
      });
    }

    if (response.status === 404) {
      throw new AppError({
        code: 'NOT_FOUND',
        message: `Arquivo do livro ${bookId} não encontrado no acervo local.`,
        retryable: false,
      });
    }

    if (!response.ok) {
      throw new AppError({
        code: 'UNAVAILABLE',
        message: `Falha ao carregar o livro ${bookId} no acervo local (HTTP ${response.status}).`,
        retryable: response.status >= 500,
      });
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      if (isAbortError(error)) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }
      throw new AppError({
        code: 'PARSE_ERROR',
        message: `O arquivo local de ${bookId} está em formato inválido.`,
        retryable: false,
        cause: error,
      });
    }

    const parsedAsset = parseBookAsset(payload, bookId);
    if (!parsedAsset) {
      throw new AppError({
        code: 'PARSE_ERROR',
        message: `O conteúdo local de ${bookId} não segue o formato esperado.`,
        retryable: false,
      });
    }

    this.cache.set(bookId, parsedAsset);
    return parsedAsset;
  }
}
