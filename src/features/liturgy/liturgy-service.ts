import { getBookById } from '../../domain/bible/books';
import { parseTranslationId } from '../../domain/bible/helpers';
import type {
  BibleLanguage,
  BibleProvider,
  BibleSource,
  Passage,
  TranslationId,
  TranslationScope,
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
const DEFAULT_FULL_PT_TRANSLATION_ID: TranslationId = 'bible-api:blivre';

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

function isPortugueseProtocanonical(
  bookId: UsfmBookId,
  language: BibleLanguage | undefined,
): boolean {
  return language === 'pt' && getBookById(bookId)?.canon === 'proto';
}

function isOldTestamentBook(bookId: UsfmBookId): boolean {
  return getBookById(bookId)?.testament === 'AT';
}

function shouldFallbackToLocalPd(error: unknown): boolean {
  if (!isAppError(error)) {
    return false;
  }
  return error.code === 'NOT_FOUND' || error.code === 'UNAVAILABLE';
}

function shouldFallbackToFullPt(error: unknown): boolean {
  if (!isAppError(error)) {
    return false;
  }
  return error.code === 'NOT_FOUND';
}

export interface LiturgyServiceOptions {
  readonly liturgyProvider: LiturgyProvider;
  readonly remoteLiturgyProvider?: LiturgyProvider;
  readonly bibleProviders: Partial<Record<BibleSource, BibleProvider>>;
  readonly localPdProvider: BibleProvider;
  readonly localPdRawId?: string;
  readonly localPdAttribution?: string;
  readonly defaultFullPtTranslationId?: TranslationId;
  readonly languageBySource?: Partial<Record<BibleSource, BibleLanguage>>;
}

export interface LiturgyLoadDayOptions {
  readonly signal?: AbortSignal;
  readonly language?: BibleLanguage;
  readonly translationScope?: TranslationScope;
  readonly defaultFullPtTranslationId?: TranslationId;
}

export interface LiturgyService {
  loadDay(
    dateIso: string,
    translationId: TranslationId,
    options?: LiturgyLoadDayOptions,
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
    defaultFullPtTranslationId: configuredFullPtId = DEFAULT_FULL_PT_TRANSLATION_ID,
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

  async function fetchFromFullPtFallback(
    fallbackTranslationId: TranslationId,
    bookId: UsfmBookId,
    chapter: number,
    signal?: AbortSignal,
  ): Promise<Passage> {
    const { source: fbSource, rawId: fbRawId } = parseTranslationId(fallbackTranslationId);
    const fallbackProvider = bibleProviders[fbSource];
    if (!fallbackProvider) {
      throw new AppError({
        code: 'UNAVAILABLE',
        message: `Nenhum provedor bíblico configurado para a tradução de fallback "${fallbackTranslationId}".`,
        retryable: false,
      });
    }
    return fallbackProvider.getChapter(fbRawId, bookId, chapter, signal);
  }

  async function fetchChapterWithFallback(
    translationId: TranslationId,
    source: BibleSource,
    rawId: string,
    language: BibleLanguage | undefined,
    translationScope: TranslationScope | undefined,
    fullPtFallbackId: TranslationId,
    bookId: UsfmBookId,
    chapter: number,
    signal?: AbortSignal,
  ): Promise<{
    passage: Passage;
    usedFallbackPd: boolean;
    usedFallbackFullPt: boolean;
    attribution?: string;
  }> {
    const activeProvider = bibleProviders[source];
    const canFallbackToPd = isPortugueseDeuterocanonical(bookId, language);
    const canFallbackToFullPt =
      isPortugueseProtocanonical(bookId, language) && fullPtFallbackId !== translationId;

    // Optimization (E05-REQ-11): for api-bible + Portuguese deuterocanonical book,
    // route directly to localPdProvider (Pe. Matos Soares) to save API.Bible quota.
    if (canFallbackToPd && source === 'api-bible') {
      const fallbackPassage = await localPdProvider.getChapter(
        localPdRawId,
        bookId,
        chapter,
        signal,
      );
      return {
        passage: fallbackPassage,
        usedFallbackPd: true,
        usedFallbackFullPt: false,
        attribution: localPdAttribution,
      };
    }

    // Optimization (E05-REQ-11): when active translation is known nt-only and reading is AT proto (PT),
    // go directly to the full PT default translation (NTLH when active, else blivre).
    if (canFallbackToFullPt && translationScope === 'nt-only' && isOldTestamentBook(bookId)) {
      const fallbackPassage = await fetchFromFullPtFallback(
        fullPtFallbackId,
        bookId,
        chapter,
        signal,
      );
      return {
        passage: fallbackPassage,
        usedFallbackPd: false,
        usedFallbackFullPt: true,
        attribution: fallbackPassage.attribution,
      };
    }

    if (activeProvider) {
      try {
        const passage = await activeProvider.getChapter(rawId, bookId, chapter, signal);
        return {
          passage,
          usedFallbackPd: false,
          usedFallbackFullPt: false,
          attribution: passage.attribution,
        };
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
            usedFallbackFullPt: false,
            attribution: localPdAttribution,
          };
        }
        if (canFallbackToFullPt && shouldFallbackToFullPt(error)) {
          const fallbackPassage = await fetchFromFullPtFallback(
            fullPtFallbackId,
            bookId,
            chapter,
            signal,
          );
          return {
            passage: fallbackPassage,
            usedFallbackPd: false,
            usedFallbackFullPt: true,
            attribution: fallbackPassage.attribution,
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
        usedFallbackFullPt: false,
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
    translationId: TranslationId,
    source: BibleSource,
    rawId: string,
    language: BibleLanguage | undefined,
    translationScope: TranslationScope | undefined,
    fullPtFallbackId: TranslationId,
    signal?: AbortSignal,
  ): Promise<LiturgicalReading> {
    const distinctChapters = Array.from(new Set(readingRef.ranges.map((r) => r.chapter)));

    const chapterResults = await Promise.all(
      distinctChapters.map(async (chapter) => {
        const result = await fetchChapterWithFallback(
          translationId,
          source,
          rawId,
          language,
          translationScope,
          fullPtFallbackId,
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
    const anyFallbackPd = chapterResults.some((item) => item.usedFallbackPd);
    const anyFallbackFullPt =
      !anyFallbackPd && chapterResults.some((item) => item.usedFallbackFullPt);

    if (anyFallbackPd) {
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
            usedFallbackFullPt: false,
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
    } else if (anyFallbackFullPt) {
      const normalized = await Promise.all(
        chapterResults.map(async (item) => {
          if (item.usedFallbackFullPt) {
            return item;
          }
          const fallbackPassage = await fetchFromFullPtFallback(
            fullPtFallbackId,
            readingRef.bookId,
            item.chapter,
            signal,
          );
          return {
            chapter: item.chapter,
            passage: fallbackPassage,
            usedFallbackPd: false,
            usedFallbackFullPt: true,
            attribution: fallbackPassage.attribution,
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

    const readingAttribution = anyFallbackPd
      ? localPdAttribution
      : trimmedPassage.attribution?.trim() || undefined;

    return {
      slot: readingRef.slot,
      label: readingRef.label,
      referenceLabel: readingRef.referenceLabel,
      ...(readingRef.psalmResponse ? { psalmResponse: readingRef.psalmResponse } : {}),
      passage: trimmedPassage,
      usedFallbackPd: anyFallbackPd,
      ...(readingAttribution ? { attribution: readingAttribution } : {}),
    };
  }

  return {
    async loadDay(
      dateIso: string,
      translationId: TranslationId,
      loadOptions?: LiturgyLoadDayOptions,
    ): Promise<LiturgicalDay> {
      const signal = loadOptions?.signal;
      if (signal?.aborted) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }

      const { source, rawId } = parseTranslationId(translationId);
      const language = loadOptions?.language ?? options.languageBySource?.[source];
      const translationScope = loadOptions?.translationScope;
      const fullPtFallbackId = loadOptions?.defaultFullPtTranslationId ?? configuredFullPtId;

      const startMark = startPerfMark();
      try {
        const schedule = await resolveSchedule(dateIso, signal);

        if (signal?.aborted) {
          throw new DOMException('The operation was aborted.', 'AbortError');
        }

        const readings = await Promise.all(
          schedule.readings.map((readingRef) =>
            loadReading(
              readingRef,
              translationId,
              source,
              rawId,
              language,
              translationScope,
              fullPtFallbackId,
              signal,
            ),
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
