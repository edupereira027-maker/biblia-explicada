import { CANONICAL_BIBLE_BOOKS, getBookById, isUsfmBookId } from '../../domain/bible/books';
import type {
  BibleBook,
  BibleProvider,
  Passage,
  Translation,
  UsfmBookId,
  Verse,
} from '../../domain/bible/types';
import { AppError } from '../../domain/shared/app-error';

export const FIGUEIREDO_RAW_ID = 'figueiredo';
export const FIGUEIREDO_TRANSLATION_ID = 'local-pd:figueiredo' as const;
export const FIGUEIREDO_TRANSLATION_NAME = 'Bíblia Figueiredo (Toma e Lê)';
export const FIGUEIREDO_LICENSE = 'CC-BY-4.0';
export const FIGUEIREDO_ATTRIBUTION = 'Bíblia Figueiredo, edição Toma e Lê (tomaele.com.br)';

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
  readonly version: number;
  readonly translationId: string;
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

function isValidBookAsset(value: unknown, expectedBookId: UsfmBookId): value is LocalPdBookAsset {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === 1 &&
    candidate.bookId === expectedBookId &&
    typeof candidate.bookName === 'string' &&
    typeof candidate.attribution === 'string' &&
    candidate.chapters !== null &&
    typeof candidate.chapters === 'object'
  );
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
      id: FIGUEIREDO_TRANSLATION_ID,
      source: 'local-pd',
      rawId: FIGUEIREDO_RAW_ID,
      language: 'pt',
      name: FIGUEIREDO_TRANSLATION_NAME,
      shortName: 'Figueiredo (PD)',
      scope: 'partial',
      bookCount: LOCAL_PD_DEUTERO_BOOK_IDS.length,
      license: FIGUEIREDO_LICENSE,
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      requiresAttribution: true,
      attribution: FIGUEIREDO_ATTRIBUTION,
    };

    return [translation];
  }

  async getBooks(rawTranslationId: string, signal?: AbortSignal): Promise<readonly BibleBook[]> {
    if (signal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }

    if (rawTranslationId !== FIGUEIREDO_RAW_ID) {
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

    if (rawTranslationId !== FIGUEIREDO_RAW_ID) {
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
    const rawVerses = asset.chapters[String(chapter)];

    if (!Array.isArray(rawVerses) || rawVerses.length === 0) {
      throw new AppError({
        code: 'NOT_FOUND',
        message: `O capítulo ${chapter} de ${asset.bookName} não foi encontrado no acervo local.`,
        retryable: false,
      });
    }

    const verses: Verse[] = rawVerses
      .filter(
        (verse): verse is Verse =>
          verse !== null &&
          typeof verse === 'object' &&
          typeof verse.number === 'number' &&
          Number.isInteger(verse.number) &&
          verse.number >= 1 &&
          typeof verse.text === 'string' &&
          verse.text.trim().length > 0,
      )
      .map((verse) => ({
        number: verse.number,
        text: verse.text.trim(),
      }))
      .sort((a, b) => a.number - b.number);

    if (verses.length === 0) {
      throw new AppError({
        code: 'NOT_FOUND',
        message: `Nenhum versículo válido encontrado em ${asset.bookName} ${chapter}.`,
        retryable: false,
      });
    }

    const canonicalName = getBookById(bookId)?.name ?? asset.bookName;

    return {
      translationId: FIGUEIREDO_TRANSLATION_ID,
      translationName: asset.translationName || FIGUEIREDO_TRANSLATION_NAME,
      language: 'pt',
      bookId,
      bookName: canonicalName,
      chapter,
      verses,
      scope: { kind: 'chapter' },
      referenceLabel: `${canonicalName} ${chapter}`,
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

    if (!isValidBookAsset(payload, bookId)) {
      throw new AppError({
        code: 'PARSE_ERROR',
        message: `O conteúdo local de ${bookId} não segue o formato esperado.`,
        retryable: false,
      });
    }

    this.cache.set(bookId, payload);
    return payload;
  }
}
