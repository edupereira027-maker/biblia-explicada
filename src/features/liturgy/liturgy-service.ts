import { getBookById } from '../../domain/bible/books';
import { parseTranslationId } from '../../domain/bible/helpers';
import type {
  BibleLanguage,
  BibleProvider,
  BibleSource,
  Passage,
  TranslationId,
  UsfmBookId,
} from '../../domain/bible/types';
import { trimPassageByRanges } from '../../domain/liturgy/trim-passage';
import type {
  LiturgicalDay,
  LiturgicalDaySchedule,
  LiturgicalReading,
  LiturgicalReadingRef,
  LiturgyProvider,
} from '../../domain/liturgy/types';
import { AppError, isAppError } from '../../domain/shared/app-error';

export const LITURGY_LOAD_DAY_MEASURE = 'liturgy:load-day' as const;

const DEFAULT_LOCAL_PD_RAW_ID = 'matos-soares';
const DEFAULT_LOCAL_PD_ATTRIBUTION =
  'Bíblia Sagrada — Tradução Pe. Matos Soares (Domínio público / CC0, via bibliacatolica/biblia, ortografia AO90)';

let markSequence = 0;

function isAbortError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return true;
  }
  return error instanceof Error && error.name === 'AbortError';
}

function startPerfMark(): string | null {
  if (typeof performance === 'undefined' || typeof performance.mark !== 'function') {
    return null;
  }
  markSequence += 1;
  const markName = `${LITURGY_LOAD_DAY_MEASURE}:start:${markSequence}`;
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
    performance.measure(LITURGY_LOAD_DAY_MEASURE, startMark);
  } catch {
    // Ignore measurement failures in environments without User Timing support.
  } finally {
    clearPerfMark(startMark);
  }
}

function isPortugueseDeuterocanonical(
  bookId: UsfmBookId,
  language: BibleLanguage | undefined,
): boolean {
  return language === 'pt' && getBookById(bookId)?.canon === 'deutero';
}

function shouldFallbackToLocalPd(error: unknown): boolean {
  if (!isAppError(error)) {
    return false;
  }
  return error.code === 'NOT_FOUND' || error.code === 'UNAVAILABLE';
}

export interface LiturgyServiceOptions {
  readonly liturgyProvider: LiturgyProvider;
  readonly remoteLiturgyProvider?: LiturgyProvider;
  readonly bibleProviders: Partial<Record<BibleSource, BibleProvider>>;
  readonly localPdProvider: BibleProvider;
  readonly localPdRawId?: string;
  readonly localPdAttribution?: string;
  readonly languageBySource?: Partial<Record<BibleSource, BibleLanguage>>;
}

export interface LiturgyService {
  loadDay(
    dateIso: string,
    translationId: TranslationId,
    options?: { readonly signal?: AbortSignal; readonly language?: BibleLanguage },
  ): Promise<LiturgicalDay>;
}

export function createLiturgyService(options: LiturgyServiceOptions): LiturgyService {
  const {
    liturgyProvider,
    remoteLiturgyProvider,
    bibleProviders,
    localPdProvider,
    localPdRawId = DEFAULT_LOCAL_PD_RAW_ID,
    localPdAttribution = DEFAULT_LOCAL_PD_ATTRIBUTION,
  } = options;

  async function resolveSchedule(
    dateIso: string,
    signal?: AbortSignal,
  ): Promise<LiturgicalDaySchedule> {
    if (remoteLiturgyProvider) {
      try {
        return await remoteLiturgyProvider.getDaySchedule(dateIso, signal);
      } catch (error) {
        if (isAbortError(error) || signal?.aborted) {
          throw new DOMException('The operation was aborted.', 'AbortError');
        }
        // Fallback to deterministic local Ordo provider per AD-12.
      }
    }
    return liturgyProvider.getDaySchedule(dateIso, signal);
  }

  async function fetchChapterWithFallback(
    source: BibleSource,
    rawId: string,
    language: BibleLanguage | undefined,
    bookId: UsfmBookId,
    chapter: number,
    signal?: AbortSignal,
  ): Promise<{ passage: Passage; usedFallbackPd: boolean; attribution?: string }> {
    const activeProvider = bibleProviders[source];
    const canFallbackToPd = isPortugueseDeuterocanonical(bookId, language);

    if (activeProvider) {
      try {
        const passage = await activeProvider.getChapter(rawId, bookId, chapter, signal);
        return { passage, usedFallbackPd: false };
      } catch (error) {
        if (isAbortError(error) || signal?.aborted) {
          throw new DOMException('The operation was aborted.', 'AbortError');
        }
        if (canFallbackToPd && shouldFallbackToLocalPd(error)) {
          const fallbackPassage = await localPdProvider.getChapter(
            localPdRawId,
            bookId,
            chapter,
            signal,
          );
          return {
            passage: fallbackPassage,
            usedFallbackPd: true,
            attribution: localPdAttribution,
          };
        }
        throw error;
      }
    }

    if (canFallbackToPd) {
      const fallbackPassage = await localPdProvider.getChapter(
        localPdRawId,
        bookId,
        chapter,
        signal,
      );
      return {
        passage: fallbackPassage,
        usedFallbackPd: true,
        attribution: localPdAttribution,
      };
    }

    throw new AppError({
      code: 'UNAVAILABLE',
      message: `Nenhum provedor bíblico configurado para a fonte "${source}".`,
      retryable: false,
    });
  }

  async function loadReading(
    readingRef: LiturgicalReadingRef,
    source: BibleSource,
    rawId: string,
    language: BibleLanguage | undefined,
    signal?: AbortSignal,
  ): Promise<LiturgicalReading> {
    const distinctChapters = Array.from(new Set(readingRef.ranges.map((r) => r.chapter)));

    const chapterResults = await Promise.all(
      distinctChapters.map(async (chapter) => {
        const result = await fetchChapterWithFallback(
          source,
          rawId,
          language,
          readingRef.bookId,
          chapter,
          signal,
        );
        return { chapter, ...result };
      }),
    );

    if (signal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }

    const chapterMap = new Map<number, Passage>();
    const anyFallback = chapterResults.some((item) => item.usedFallbackPd);

    if (anyFallback) {
      const normalized = await Promise.all(
        chapterResults.map(async (item) => {
          if (item.usedFallbackPd) {
            return item;
          }
          const fallbackPassage = await localPdProvider.getChapter(
            localPdRawId,
            readingRef.bookId,
            item.chapter,
            signal,
          );
          return {
            chapter: item.chapter,
            passage: fallbackPassage,
            usedFallbackPd: true,
            attribution: localPdAttribution,
          };
        }),
      );

      if (signal?.aborted) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }

      for (const item of normalized) {
        chapterMap.set(item.chapter, item.passage);
      }
    } else {
      for (const item of chapterResults) {
        chapterMap.set(item.chapter, item.passage);
      }
    }

    const trimmedPassage = trimPassageByRanges(
      chapterMap,
      readingRef.ranges,
      readingRef.referenceLabel,
    );

    return {
      slot: readingRef.slot,
      label: readingRef.label,
      referenceLabel: readingRef.referenceLabel,
      ...(readingRef.psalmResponse ? { psalmResponse: readingRef.psalmResponse } : {}),
      passage: trimmedPassage,
      usedFallbackPd: anyFallback,
      ...(anyFallback ? { attribution: localPdAttribution } : {}),
    };
  }

  return {
    async loadDay(
      dateIso: string,
      translationId: TranslationId,
      loadOptions?: { readonly signal?: AbortSignal; readonly language?: BibleLanguage },
    ): Promise<LiturgicalDay> {
      const signal = loadOptions?.signal;
      if (signal?.aborted) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }

      const { source, rawId } = parseTranslationId(translationId);
      const language = loadOptions?.language ?? options.languageBySource?.[source];

      const startMark = startPerfMark();
      try {
        const schedule = await resolveSchedule(dateIso, signal);

        if (signal?.aborted) {
          throw new DOMException('The operation was aborted.', 'AbortError');
        }

        const readings = await Promise.all(
          schedule.readings.map((readingRef) =>
            loadReading(readingRef, source, rawId, language, signal),
          ),
        );

        if (signal?.aborted) {
          throw new DOMException('The operation was aborted.', 'AbortError');
        }

        finishPerfMeasure(startMark);

        return {
          date: schedule.date,
          title: schedule.title,
          season: schedule.season,
          color: schedule.color,
          readings,
        };
      } catch (error) {
        clearPerfMark(startMark);
        throw error;
      }
    },
  };
}
