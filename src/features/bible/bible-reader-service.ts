import { isUsfmBookId } from '../../domain/bible/books';
import { isValidTranslationId, parseTranslationId } from '../../domain/bible/helpers';
import type {
  BibleProvider,
  BibleSource,
  Passage,
  TranslationId,
  UsfmBookId,
} from '../../domain/bible/types';
import { AppError } from '../../domain/shared/app-error';
import { LAST_READING_KEY } from '../../domain/shared/storage-port';
import type { LastReadingRecord, StoragePort } from '../../domain/shared/storage-port';

export interface ReadingTarget {
  readonly translationId: TranslationId;
  readonly bookId: UsfmBookId;
  readonly chapter: number;
}

export const DEFAULT_READING_TARGET: ReadingTarget = {
  translationId: 'bible-api:blivre',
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
        clearPerfMark(startMark);
        throw error;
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
