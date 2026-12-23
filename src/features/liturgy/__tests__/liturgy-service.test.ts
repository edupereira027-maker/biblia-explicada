import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BibleProvider, Passage, UsfmBookId } from '../../../domain/bible/types';
import type { LiturgicalDaySchedule, LiturgyProvider } from '../../../domain/liturgy/types';
import { AppError } from '../../../domain/shared/app-error';
import {
  FIGUEIREDO_ATTRIBUTION,
  FIGUEIREDO_TRANSLATION_ID,
} from '../../../adapters/pd-local/local-pd-bible-provider';
import {
  createLiturgyService,
  LITURGY_LOAD_DAY_MEASURE,
} from '../liturgy-service';

function makePassage(bookId: UsfmBookId, chapter: number, count = 10, translationId = 'bible-api:blivre'): Passage {
  return {
    translationId: translationId as Passage['translationId'],
    translationName: translationId === FIGUEIREDO_TRANSLATION_ID ? 'Bíblia Figueiredo (Toma e Lê)' : 'Bíblia Livre',
    language: 'pt',
    bookId,
    bookName: bookId,
    chapter,
    verses: Array.from({ length: count }, (_, i) => ({
      number: i + 1,
      text: `${bookId} ${chapter}:${i + 1}`,
    })),
    scope: { kind: 'chapter' },
    referenceLabel: `${bookId} ${chapter}`,
  };
}

function makeSchedule(readings: LiturgicalDaySchedule['readings']): LiturgicalDaySchedule {
  return {
    date: '2026-11-02',
    title: 'Teste',
    season: 'ordinary',
    color: 'purple',
    sundayCycle: 'A',
    weekdayCycle: 'II',
    readings,
  };
}

function makeBibleProvider(impl: BibleProvider['getChapter']): BibleProvider {
  return {
    source: 'bible-api',
    listTranslations: vi.fn().mockResolvedValue([]),
    getBooks: vi.fn().mockResolvedValue([]),
    getChapter: vi.fn(impl),
  };
}

describe('LiturgyService', () => {
  afterEach(() => {
    performance.clearMeasures(LITURGY_LOAD_DAY_MEASURE);
  });

  it('loads readings, trims verses, falls back to local-pd for PT deutero books, and records performance measure', async () => {
    const liturgyProvider: LiturgyProvider = {
      getDaySchedule: vi.fn().mockResolvedValue(
        makeSchedule([
          {
            slot: 'first-reading',
            label: '1ª Leitura',
            bookId: 'WIS',
            ranges: [{ chapter: 3, startVerse: 1, endVerse: 3 }],
            referenceLabel: 'Sb 3,1-3',
          },
          {
            slot: 'psalm',
            label: 'Salmo',
            bookId: 'PSA',
            ranges: [
              { chapter: 23, startVerse: 1, endVerse: 2 },
              { chapter: 23, startVerse: 4, endVerse: 4 },
            ],
            referenceLabel: 'Sl 22(23),1-2.4',
          },
          {
            slot: 'gospel',
            label: 'Evangelho',
            bookId: 'JHN',
            ranges: [{ chapter: 6, startVerse: 1, endVerse: 2 }],
            referenceLabel: 'Jo 6,1-2',
          },
        ]),
      ),
    };

    const activeProvider = makeBibleProvider(async (_raw, bookId, chapter) => {
      if (bookId === 'WIS') {
        throw new AppError({
          code: 'NOT_FOUND',
          message: 'Deuterocanonical book unavailable in active translation',
          retryable: false,
        });
      }
      return makePassage(bookId, chapter, 10);
    });

    const localPdProvider: BibleProvider = {
      source: 'local-pd',
      listTranslations: vi.fn().mockResolvedValue([]),
      getBooks: vi.fn().mockResolvedValue([]),
      getChapter: vi.fn(async (_raw, bookId, chapter) =>
        makePassage(bookId, chapter, 10, FIGUEIREDO_TRANSLATION_ID),
      ),
    };

    const service = createLiturgyService({
      liturgyProvider,
      bibleProviders: { 'bible-api': activeProvider },
      localPdProvider,
    });

    const day = await service.loadDay('2026-11-02', 'bible-api:blivre', { language: 'pt' });
    expect(day.readings).toHaveLength(3);

    const wis = day.readings[0];
    expect(wis.usedFallbackPd).toBe(true);
    expect(wis.attribution).toBe(FIGUEIREDO_ATTRIBUTION);
    expect(wis.passage.scope).toEqual({ kind: 'verses', numbers: [1, 2, 3] });

    const psalm = day.readings[1];
    expect(psalm.usedFallbackPd).toBe(false);
    expect(psalm.passage.scope).toEqual({ kind: 'verses', numbers: [1, 2, 4] });

    const measures = performance.getEntriesByName(LITURGY_LOAD_DAY_MEASURE);
    expect(measures.length).toBeGreaterThanOrEqual(1);
  });

  it('falls back to local liturgyProvider when optional remoteLiturgyProvider fails', async () => {
    const remoteLiturgyProvider: LiturgyProvider = {
      getDaySchedule: vi.fn().mockRejectedValue(
        new AppError({ code: 'UNAVAILABLE', message: 'HTTP 503', retryable: true }),
      ),
    };
    const liturgyProvider: LiturgyProvider = {
      getDaySchedule: vi.fn().mockResolvedValue(
        makeSchedule([
          {
            slot: 'gospel',
            label: 'Evangelho',
            bookId: 'MAT',
            ranges: [{ chapter: 5, startVerse: 1, endVerse: 2 }],
            referenceLabel: 'Mt 5,1-2',
          },
        ]),
      ),
    };

    const service = createLiturgyService({
      liturgyProvider,
      remoteLiturgyProvider,
      bibleProviders: {
        'bible-api': makeBibleProvider(async (_raw, bookId, chapter) =>
          makePassage(bookId, chapter, 5),
        ),
      },
      localPdProvider: makeBibleProvider(async (_raw, bookId, chapter) =>
        makePassage(bookId, chapter, 5, FIGUEIREDO_TRANSLATION_ID),
      ),
    });

    const day = await service.loadDay('2026-06-16', 'bible-api:blivre');
    expect(remoteLiturgyProvider.getDaySchedule).toHaveBeenCalledTimes(1);
    expect(liturgyProvider.getDaySchedule).toHaveBeenCalledTimes(1);
    expect(day.readings[0].referenceLabel).toBe('Mt 5,1-2');
  });

  it('fetches multi-chapter ranges in parallel and preserves verse order', async () => {
    const liturgyProvider: LiturgyProvider = {
      getDaySchedule: vi.fn().mockResolvedValue(
        makeSchedule([
          {
            slot: 'first-reading',
            label: '1ª Leitura',
            bookId: 'ISA',
            ranges: [
              { chapter: 52, startVerse: 13, endVerse: 14 },
              { chapter: 53, startVerse: 1, endVerse: 2 },
            ],
            referenceLabel: 'Is 52,13—53,2',
          },
        ]),
      ),
    };

    const service = createLiturgyService({
      liturgyProvider,
      bibleProviders: {
        'bible-api': makeBibleProvider(async (_raw, bookId, chapter) =>
          makePassage(bookId, chapter, 15),
        ),
      },
      localPdProvider: makeBibleProvider(async (_raw, bookId, chapter) =>
        makePassage(bookId, chapter, 15, FIGUEIREDO_TRANSLATION_ID),
      ),
    });

    const day = await service.loadDay('2026-04-03', 'bible-api:blivre');
    expect(day.readings[0].passage.verses.map((v) => v.text)).toEqual([
      'ISA 52:13',
      'ISA 52:14',
      'ISA 53:1',
      'ISA 53:2',
    ]);
  });

  it('does not fall back to local-pd for non-PT or omitted language deuterocanonical readings', async () => {
    const liturgyProvider: LiturgyProvider = {
      getDaySchedule: vi.fn().mockResolvedValue(
        makeSchedule([
          {
            slot: 'first-reading',
            label: '1ª Leitura',
            bookId: 'WIS',
            ranges: [{ chapter: 3, startVerse: 1, endVerse: 2 }],
            referenceLabel: 'Wis 3:1-2',
          },
        ]),
      ),
    };

    const notFoundError = new AppError({
      code: 'NOT_FOUND',
      message: 'Not found in active translation',
      retryable: false,
    });
    const activeProvider = makeBibleProvider(async () => {
      throw notFoundError;
    });
    const localPdProvider = makeBibleProvider(async (_raw, bookId, chapter) =>
      makePassage(bookId, chapter, 5, FIGUEIREDO_TRANSLATION_ID),
    );

    const service = createLiturgyService({
      liturgyProvider,
      bibleProviders: { 'bible-api': activeProvider },
      localPdProvider,
    });

    await expect(
      service.loadDay('2026-11-02', 'bible-api:web', { language: 'en' }),
    ).rejects.toBe(notFoundError);
    await expect(service.loadDay('2026-11-02', 'bible-api:web')).rejects.toBe(notFoundError);
    expect(localPdProvider.getChapter).not.toHaveBeenCalled();
  });

  it('propagates AppError thrown by localPdProvider during PT fallback', async () => {
    const liturgyProvider: LiturgyProvider = {
      getDaySchedule: vi.fn().mockResolvedValue(
        makeSchedule([
          {
            slot: 'first-reading',
            label: '1ª Leitura',
            bookId: 'WIS',
            ranges: [{ chapter: 3, startVerse: 1, endVerse: 2 }],
            referenceLabel: 'Sb 3,1-2',
          },
        ]),
      ),
    };

    const activeProvider = makeBibleProvider(async () => {
      throw new AppError({
        code: 'NOT_FOUND',
        message: 'Missing in active',
        retryable: false,
      });
    });
    const pdError = new AppError({
      code: 'NETWORK',
      message: 'Failed to load local asset',
      retryable: true,
    });
    const localPdProvider: BibleProvider = {
      source: 'local-pd',
      listTranslations: vi.fn().mockResolvedValue([]),
      getBooks: vi.fn().mockResolvedValue([]),
      getChapter: vi.fn().mockRejectedValue(pdError),
    };

    const service = createLiturgyService({
      liturgyProvider,
      bibleProviders: { 'bible-api': activeProvider },
      localPdProvider,
    });

    await expect(
      service.loadDay('2026-11-02', 'bible-api:blivre', { language: 'pt' }),
    ).rejects.toBe(pdError);
  });

  it('keeps all chapters of a multi-chapter deuterocanonical reading on local-pd when one chapter falls back', async () => {
    const liturgyProvider: LiturgyProvider = {
      getDaySchedule: vi.fn().mockResolvedValue(
        makeSchedule([
          {
            slot: 'first-reading',
            label: '1ª Leitura',
            bookId: 'TOB',
            ranges: [
              { chapter: 1, startVerse: 3, endVerse: 3 },
              { chapter: 2, startVerse: 1, endVerse: 2 },
            ],
            referenceLabel: 'Tb 1,3; 2,1-2',
          },
        ]),
      ),
    };

    const activeProvider = makeBibleProvider(async (_raw, bookId, chapter) => {
      if (chapter === 2) {
        throw new AppError({
          code: 'NOT_FOUND',
          message: 'Chapter missing in active translation',
          retryable: false,
        });
      }
      return makePassage(bookId, chapter, 5, 'bible-api:blivre');
    });

    const localPdProvider: BibleProvider = {
      source: 'local-pd',
      listTranslations: vi.fn().mockResolvedValue([]),
      getBooks: vi.fn().mockResolvedValue([]),
      getChapter: vi.fn(async (_raw, bookId, chapter) =>
        makePassage(bookId, chapter, 5, FIGUEIREDO_TRANSLATION_ID),
      ),
    };

    const service = createLiturgyService({
      liturgyProvider,
      bibleProviders: { 'bible-api': activeProvider },
      localPdProvider,
    });

    const day = await service.loadDay('2026-11-02', 'bible-api:blivre', { language: 'pt' });
    const reading = day.readings[0];
    expect(reading.usedFallbackPd).toBe(true);
    expect(reading.attribution).toBe(FIGUEIREDO_ATTRIBUTION);
    expect(reading.passage.translationId).toBe(FIGUEIREDO_TRANSLATION_ID);
    expect(localPdProvider.getChapter).toHaveBeenCalledWith('figueiredo', 'TOB', 1, undefined);
    expect(localPdProvider.getChapter).toHaveBeenCalledWith('figueiredo', 'TOB', 2, undefined);
    expect(reading.passage.verses.map((v) => v.text)).toEqual([
      'TOB 1:3',
      'TOB 2:1',
      'TOB 2:2',
    ]);
  });

  it('aborts without recording liturgy:load-day measure', async () => {
    const controller = new AbortController();
    const liturgyProvider: LiturgyProvider = {
      getDaySchedule: vi.fn().mockImplementation(async () => {
        controller.abort();
        throw new DOMException('Aborted', 'AbortError');
      }),
    };

    const service = createLiturgyService({
      liturgyProvider,
      bibleProviders: {},
      localPdProvider: makeBibleProvider(async (_raw, bookId, chapter) =>
        makePassage(bookId, chapter, 5, FIGUEIREDO_TRANSLATION_ID),
      ),
    });

    await expect(
      service.loadDay('2026-06-16', 'bible-api:blivre', { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });

    expect(performance.getEntriesByName(LITURGY_LOAD_DAY_MEASURE)).toHaveLength(0);
  });
});
