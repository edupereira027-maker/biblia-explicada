import { getBookById, isUsfmBookId } from '../../domain/bible/books';
import {
  API_BIBLE_NTLH_TRANSLATION_ID,
  isValidTranslationId,
  parseTranslationId,
} from '../../domain/bible/helpers';
import type {
  BibleProvider,
  BibleSource,
  Passage,
  Translation,
  TranslationId,
  UsfmBookId,
} from '../../domain/bible/types';
import { AppError, isAppError } from '../../domain/shared/app-error';
import {
  ACTIVE_TRANSLATION_KEY,
  LAST_READING_KEY,
  NTLH_PROMOTED_KEY,
} from '../../domain/shared/storage-port';
import type { LastReadingRecord, StoragePort } from '../../domain/shared/storage-port';

export interface ReadingTarget {
  readonly translationId: TranslationId;
  readonly bookId: UsfmBookId;
  readonly chapter: number;
}

export const DEFAULT_FALLBACK_TRANSLATION_ID: TranslationId = 'bible-api:blivre';
export const DEFAULT_NTLH_TRANSLATION_ID: TranslationId = API_BIBLE_NTLH_TRANSLATION_ID;

export const DEFAULT_READING_TARGET: ReadingTarget = {
  translationId: DEFAULT_FALLBACK_TRANSLATION_ID,
  bookId: 'JHN',
  chapter: 1,
};

export const LOAD_CHAPTER_MEASURE = 'bible:load-chapter' as const;

let markSequence = 0;

function isValidLastReadingRecord(value: unknown): value is LastReadingRecord {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === 1 &&
    isValidTranslationId(candidate.translationId) &&
    isUsfmBookId(candidate.bookId) &&
    typeof candidate.chapter === 'number' &&
    Number.isInteger(candidate.chapter) &&
    candidate.chapter >= 1 &&
    typeof candidate.updatedAt === 'string' &&
    candidate.updatedAt.length > 0
  );
}

export function readLastReading(storage: StoragePort): ReadingTarget {
  const stored = storage.get<unknown>(LAST_READING_KEY);
  if (!isValidLastReadingRecord(stored)) {
    return DEFAULT_READING_TARGET;
  }
  return {
    translationId: stored.translationId,
    bookId: stored.bookId,
    chapter: stored.chapter,
  };
}

export function saveLastReading(storage: StoragePort, passage: Passage): void {
  const record: LastReadingRecord = {
    version: 1,
    translationId: passage.translationId,
    bookId: passage.bookId,
    chapter: passage.chapter,
    updatedAt: new Date().toISOString(),
  };
  storage.set<LastReadingRecord>(LAST_READING_KEY, record);
}

export function readActiveTranslation(storage: StoragePort): TranslationId | null {
  const stored = storage.get<unknown>(ACTIVE_TRANSLATION_KEY);
  if (!isValidTranslationId(stored)) {
    return null;
  }
  return stored;
}

export function saveActiveTranslation(
  storage: StoragePort,
  translationId: TranslationId,
): void {
  if (!isValidTranslationId(translationId)) {
    return;
  }
  storage.set<TranslationId>(ACTIVE_TRANSLATION_KEY, translationId);
}

export function markNtlhPromoted(storage: StoragePort): void {
  storage.set<boolean>(NTLH_PROMOTED_KEY, true);
}

export interface TranslationReconciliationResult {
  readonly translationId: TranslationId;
  readonly promoted: boolean;
  readonly fellBack: boolean;
}

export interface TranslationReconciliationOptions {
  readonly allowLegacyTranslations?: boolean;
}

export function reconcileActiveTranslationWithCatalog(
  storage: StoragePort,
  currentTranslationId: TranslationId,
  catalog: readonly Translation[],
  options: TranslationReconciliationOptions = {},
): TranslationReconciliationResult {
  const { allowLegacyTranslations = true } = options;
  const ntlhAvailable = catalog.some((item) => item.id === DEFAULT_NTLH_TRANSLATION_ID);
  const hasPromotedFlag = storage.get<unknown>(NTLH_PROMOTED_KEY) === true;

  let currentSource: BibleSource | null = null;
  try {
    currentSource = parseTranslationId(currentTranslationId).source;
  } catch {
    currentSource = null;
  }

  // If legacy translations are disabled, migrate saved bible-api/helloao selections to NTLH when available.
  if (
    !allowLegacyTranslations &&
    (currentSource === 'bible-api' || currentSource === 'helloao')
  ) {
    if (ntlhAvailable) {
      markNtlhPromoted(storage);
      saveActiveTranslation(storage, DEFAULT_NTLH_TRANSLATION_ID);
      return {
        translationId: DEFAULT_NTLH_TRANSLATION_ID,
        promoted: true,
        fellBack: false,
      };
    }
    if (currentTranslationId !== DEFAULT_FALLBACK_TRANSLATION_ID) {
      saveActiveTranslation(storage, DEFAULT_FALLBACK_TRANSLATION_ID);
      return {
        translationId: DEFAULT_FALLBACK_TRANSLATION_ID,
        promoted: false,
        fellBack: true,
      };
    }
  }

  // If previously using an api-bible translation that is no longer configured/available,
  // silently fall back to the open default (bible-api:blivre) and persist the fallback.
  if (currentSource === 'api-bible') {
    const stillAvailable = catalog.some((item) => item.id === currentTranslationId);
    if (!stillAvailable) {
      saveActiveTranslation(storage, DEFAULT_FALLBACK_TRANSLATION_ID);
      return {
        translationId: DEFAULT_FALLBACK_TRANSLATION_ID,
        promoted: false,
        fellBack: true,
      };
    }
    return {
      translationId: currentTranslationId,
      promoted: false,
      fellBack: false,
    };
  }

  // Promote new devices or legacy blivre default once to NTLH when API.Bible is available.
  if (
    ntlhAvailable &&
    !hasPromotedFlag &&
    currentTranslationId === DEFAULT_FALLBACK_TRANSLATION_ID
  ) {
    markNtlhPromoted(storage);
    saveActiveTranslation(storage, DEFAULT_NTLH_TRANSLATION_ID);
    return {
      translationId: DEFAULT_NTLH_TRANSLATION_ID,
      promoted: true,
      fellBack: false,
    };
  }

  return {
    translationId: currentTranslationId,
    promoted: false,
    fellBack: false,
  };
}

function startPerfMark(): string | null {
  if (typeof performance === 'undefined' || typeof performance.mark !== 'function') {
    return null;
  }
  markSequence += 1;
  const markName = `${LOAD_CHAPTER_MEASURE}:start:${markSequence}`;
  try {
    performance.mark(markName);
    return markName;
  } catch {
    return null;
  }
}

function clearPerfMark(startMark: string | null): void {
  if (!startMark || typeof performance === 'undefined') {
    return;
  }
  try {
    performance.clearMarks?.(startMark);
  } catch {
    // Ignore cleanup errors.
  }
}

function finishPerfMeasure(startMark: string | null): void {
  if (
    !startMark ||
    typeof performance === 'undefined' ||
    typeof performance.measure !== 'function'
  ) {
    return;
  }
  try {
    performance.measure(LOAD_CHAPTER_MEASURE, startMark);
  } catch {
    // Ignore measurement failures in environments without User Timing support.
  } finally {
    clearPerfMark(startMark);
  }
}

export interface BibleReaderServiceOptions {
  readonly storage: StoragePort;
  readonly providers: Partial<Record<BibleSource, BibleProvider>>;
}

export interface BibleReaderService {
  getInitialTarget(): ReadingTarget;
  loadChapter(target: ReadingTarget, signal?: AbortSignal): Promise<Passage>;
}

export function createBibleReaderService(options: BibleReaderServiceOptions): BibleReaderService {
  const { storage, providers } = options;

  return {
    getInitialTarget(): ReadingTarget {
      return readLastReading(storage);
    },

    async loadChapter(target: ReadingTarget, signal?: AbortSignal): Promise<Passage> {
      const { source, rawId } = parseTranslationId(target.translationId);
      const provider = providers[source];

      if (!provider) {
        throw new AppError({
          code: 'UNAVAILABLE',
          message: 'A tradução selecionada não está disponível no momento.',
          retryable: false,
        });
      }

      const startMark = startPerfMark();
      let passage: Passage;
      try {
        passage = await provider.getChapter(rawId, target.bookId, target.chapter, signal);
      } catch (error) {
        const isAbort =
          Boolean(signal?.aborted) ||
          (error instanceof DOMException && error.name === 'AbortError') ||
          (error instanceof Error && error.name === 'AbortError');
        const isRetryableSourceFailure =
          !isAppError(error) ||
          error.code === 'UNAVAILABLE' ||
          error.code === 'RATE_LIMITED' ||
          error.code === 'NETWORK';
        const fallbackProvider = providers['bible-api'];
        const canFallbackToOpenPt =
          source === 'api-bible' &&
          !isAbort &&
          isRetryableSourceFailure &&
          Boolean(fallbackProvider) &&
          getBookById(target.bookId)?.canon === 'proto';

        if (!canFallbackToOpenPt || !fallbackProvider) {
          clearPerfMark(startMark);
          throw error;
        }

        try {
          const fallbackPassage = await fallbackProvider.getChapter(
            'blivre',
            target.bookId,
            target.chapter,
            signal,
          );
          if (signal?.aborted) {
            clearPerfMark(startMark);
            throw new DOMException('The operation was aborted.', 'AbortError');
          }
          finishPerfMeasure(startMark);
          saveLastReading(storage, {
            ...fallbackPassage,
            translationId: target.translationId,
          });
          return fallbackPassage;
        } catch (fallbackError) {
          clearPerfMark(startMark);
          if (
            signal?.aborted ||
            (fallbackError instanceof DOMException && fallbackError.name === 'AbortError') ||
            (fallbackError instanceof Error && fallbackError.name === 'AbortError')
          ) {
            throw fallbackError;
          }
          throw error;
        }
      }

      if (signal?.aborted) {
        clearPerfMark(startMark);
        throw new DOMException('The operation was aborted.', 'AbortError');
      }

      finishPerfMeasure(startMark);
      saveLastReading(storage, passage);
      return passage;
    },
  };
}
