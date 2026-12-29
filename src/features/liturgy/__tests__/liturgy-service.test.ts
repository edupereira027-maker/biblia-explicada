import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalOrdoLiturgyProvider } from '../../../adapters/liturgy/local-ordo-liturgy-provider';
import {
  LocalPdBibleProvider,
  MATOS_SOARES_ATTRIBUTION,
  MATOS_SOARES_RAW_ID,
  MATOS_SOARES_TRANSLATION_ID,
  MATOS_SOARES_TRANSLATION_NAME,
} from '../../../adapters/pd-local/local-pd-bible-provider';
import { API_BIBLE_NTLH_TRANSLATION_ID } from '../../../domain/bible/helpers';
import type { BibleProvider, Passage, UsfmBookId } from '../../../domain/bible/types';
import type { LiturgicalDaySchedule, LiturgyProvider } from '../../../domain/liturgy/types';
import { AppError } from '../../../domain/shared/app-error';
import {
  createLiturgyService,
  LITURGY_LOAD_DAY_MEASURE,
} from '../liturgy-service';

function makePassage(
  bookId: UsfmBookId,
  chapter: number,
  count = 10,
  translationId = 'bible-api:blivre',
): Passage {
  return {
    translationId: translationId as Passage['translationId'],
    translationName:
      translationId === MATOS_SOARES_TRANSLATION_ID
        ? MATOS_SOARES_TRANSLATION_NAME
        : 'Bíblia Livre',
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
        makePassage(bookId, chapter, 10, MATOS_SOARES_TRANSLATION_ID),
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
    expect(wis.attribution).toBe(MATOS_SOARES_ATTRIBUTION);
    expect(wis.passage.translationId).toBe(MATOS_SOARES_TRANSLATION_ID);
    expect(wis.passage.scope).toEqual({ kind: 'verses', numbers: [1, 2, 3] });

    const psalm = day.readings[1];
    expect(psalm.usedFallbackPd).toBe(false);
    expect(psalm.passage.scope).toEqual({ kind: 'verses', numbers: [1, 2, 4] });

    const measures = performance.getEntriesByName(LITURGY_LOAD_DAY_MEASURE);
    expect(measures.length).toBeGreaterThanOrEqual(1);
  });

  it('resolves real Pe. Matos Soares verses for deuterocanonical dates (2026-12-27 SIR and 2026-11-02 WIS)', async () => {
    const pdDir = resolve(process.cwd(), 'public', 'pd-bible', 'pt');
    const localPdProvider = new LocalPdBibleProvider({
      fetchImpl: async (input) => {
        const match = /\/([A-Z0-9]{3})\.json$/.exec(String(input));
        if (!match) {
          return new Response('Not found', { status: 404 });
        }
        return new Response(readFileSync(resolve(pdDir, `${match[1]}.json`), 'utf8'), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      },
    });

    const activeProvider = makeBibleProvider(async (_raw, bookId, chapter) => {
      if (localPdProvider.hasBook(bookId)) {
        throw new AppError({ code: 'NOT_FOUND', message: 'Not in 66-book canon', retryable: false });
      }
      return makePassage(bookId, chapter, 50);
    });

    const service = createLiturgyService({
      liturgyProvider: new LocalOrdoLiturgyProvider(),
      bibleProviders: { 'bible-api': activeProvider },
      localPdProvider,
    });

    const holyFamily = await service.loadDay('2026-12-27', 'bible-api:blivre', { language: 'pt' });
    expect(holyFamily.readings[0].passage.bookId).toBe('SIR');
    expect(holyFamily.readings[0].usedFallbackPd).toBe(true);
    expect(holyFamily.readings[0].attribution).toBe(MATOS_SOARES_ATTRIBUTION);
    expect(holyFamily.readings[0].passage.translationId).toBe(MATOS_SOARES_TRANSLATION_ID);
    expect(holyFamily.readings[0].passage.verses.map((v) => v.number)).toEqual([
      2, 3, 4, 5, 6, 12, 13, 14,
    ]);
    expect(holyFamily.readings[0].passage.verses[0].text).toContain('Ouvi, filhos');

    const allSouls = await service.loadDay('2026-11-02', 'bible-api:blivre', { language: 'pt' });
    expect(allSouls.readings[0].passage.bookId).toBe('WIS');
    expect(allSouls.readings[0].usedFallbackPd).toBe(true);
    expect(allSouls.readings[0].attribution).toBe(MATOS_SOARES_ATTRIBUTION);
    expect(allSouls.readings[0].passage.verses.map((v) => v.number)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
    expect(allSouls.readings[0].passage.verses[0].text).toContain('almas dos justos');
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
        makePassage(bookId, chapter, 5, MATOS_SOARES_TRANSLATION_ID),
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
        makePassage(bookId, chapter, 15, MATOS_SOARES_TRANSLATION_ID),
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
      makePassage(bookId, chapter, 5, MATOS_SOARES_TRANSLATION_ID),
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
      code: 'PARSE_ERROR',
      message: 'Corrupted local asset',
      retryable: false,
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
        makePassage(bookId, chapter, 5, MATOS_SOARES_TRANSLATION_ID),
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
    expect(reading.attribution).toBe(MATOS_SOARES_ATTRIBUTION);
    expect(reading.passage.translationId).toBe(MATOS_SOARES_TRANSLATION_ID);
    expect(localPdProvider.getChapter).toHaveBeenCalledWith(
      MATOS_SOARES_RAW_ID,
      'TOB',
      1,
      undefined,
    );
    expect(localPdProvider.getChapter).toHaveBeenCalledWith(
      MATOS_SOARES_RAW_ID,
      'TOB',
      2,
      undefined,
    );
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
        makePassage(bookId, chapter, 5, MATOS_SOARES_TRANSLATION_ID),
      ),
    });

    await expect(
      service.loadDay('2026-06-16', 'bible-api:blivre', { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });

    expect(performance.getEntriesByName(LITURGY_LOAD_DAY_MEASURE)).toHaveLength(0);
  });

  it('routes api-bible PT deuterocanonical readings directly to Pe. Matos Soares without calling api-bible, and preserves SBB attribution on proto readings (E05-REQ-11)', async () => {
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
          {
            slot: 'gospel',
            label: 'Evangelho',
            bookId: 'JHN',
            ranges: [{ chapter: 3, startVerse: 16, endVerse: 16 }],
            referenceLabel: 'Jo 3,16',
          },
        ]),
      ),
    };

    const apiBibleProvider: BibleProvider = {
      source: 'api-bible',
      listTranslations: vi.fn().mockResolvedValue([]),
      getBooks: vi.fn().mockResolvedValue([]),
      getChapter: vi.fn(async (_raw, bookId, chapter) => ({
        ...makePassage(bookId, chapter, 20, API_BIBLE_NTLH_TRANSLATION_ID),
        translationName: 'Nova Tradução na Linguagem de Hoje',
        attribution: '© Sociedade Bíblica do Brasil',
      })),
    };

    const localPdProvider: BibleProvider = {
      source: 'local-pd',
      listTranslations: vi.fn().mockResolvedValue([]),
      getBooks: vi.fn().mockResolvedValue([]),
      getChapter: vi.fn(async (_raw, bookId, chapter) =>
        makePassage(bookId, chapter, 10, MATOS_SOARES_TRANSLATION_ID),
      ),
    };

    const service = createLiturgyService({
      liturgyProvider,
      bibleProviders: { 'api-bible': apiBibleProvider },
      localPdProvider,
    });

    const day = await service.loadDay('2026-11-02', API_BIBLE_NTLH_TRANSLATION_ID, {
      language: 'pt',
    });

    // WIS went straight to localPdProvider without wasting API.Bible quota
    expect(apiBibleProvider.getChapter).toHaveBeenCalledTimes(1);
    expect(apiBibleProvider.getChapter).toHaveBeenCalledWith(
      'acef2bc597c450a1-01',
      'JHN',
      3,
      undefined,
    );
    expect(day.readings[0].usedFallbackPd).toBe(true);
    expect(day.readings[0].attribution).toBe(MATOS_SOARES_ATTRIBUTION);

    // Gospel came from NTLH with SBB attribution preserved
    expect(day.readings[1].usedFallbackPd).toBe(false);
    expect(day.readings[1].attribution).toBe('© Sociedade Bíblica do Brasil');
  });

  it('falls back to full PT default (NTLH when active, else blivre) for nt-only/partial PT translations and propagates AppError if fallback fails (E05-REQ-11)', async () => {
    const liturgyProvider: LiturgyProvider = {
      getDaySchedule: vi.fn().mockResolvedValue(
        makeSchedule([
          {
            slot: 'first-reading',
            label: '1ª Leitura',
            bookId: 'ISA',
            ranges: [{ chapter: 52, startVerse: 1, endVerse: 2 }],
            referenceLabel: 'Is 52,1-2',
          },
          {
            slot: 'gospel',
            label: 'Evangelho',
            bookId: 'JHN',
            ranges: [{ chapter: 3, startVerse: 1, endVerse: 2 }],
            referenceLabel: 'Jo 3,1-2',
          },
        ]),
      ),
    };

    const bibleApiProvider = makeBibleProvider(async (rawId, bookId, chapter) => {
      if (rawId === 'blt' && bookId === 'ISA') {
        throw new AppError({
          code: 'NOT_FOUND',
          message: 'AT absent in BLT',
          retryable: false,
        });
      }
      return makePassage(bookId, chapter, 10, `bible-api:${rawId}`);
    });

    const apiBibleProvider: BibleProvider = {
      source: 'api-bible',
      listTranslations: vi.fn().mockResolvedValue([]),
      getBooks: vi.fn().mockResolvedValue([]),
      getChapter: vi.fn(async (_raw, bookId, chapter) => ({
        ...makePassage(bookId, chapter, 10, API_BIBLE_NTLH_TRANSLATION_ID),
        translationName: 'Nova Tradução na Linguagem de Hoje',
        attribution: '© Sociedade Bíblica do Brasil',
      })),
    };

    const localPdProvider = makeBibleProvider(async (_raw, bookId, chapter) =>
      makePassage(bookId, chapter, 10, MATOS_SOARES_TRANSLATION_ID),
    );

    const service = createLiturgyService({
      liturgyProvider,
      bibleProviders: {
        'bible-api': bibleApiProvider,
        'api-bible': apiBibleProvider,
      },
      localPdProvider,
    });

    // 1. With NTLH active as default full PT translation
    const dayWithNtlhFallback = await service.loadDay('2026-12-20', 'bible-api:blt', {
      language: 'pt',
      defaultFullPtTranslationId: API_BIBLE_NTLH_TRANSLATION_ID,
    });
    expect(dayWithNtlhFallback.readings[0].passage.translationId).toBe(
      API_BIBLE_NTLH_TRANSLATION_ID,
    );
    expect(dayWithNtlhFallback.readings[0].attribution).toBe('© Sociedade Bíblica do Brasil');
    expect(dayWithNtlhFallback.readings[1].passage.translationId).toBe('bible-api:blt');

    // 2. Without NTLH, falls back to blivre
    const dayWithBlivreFallback = await service.loadDay('2026-12-20', 'bible-api:blt', {
      language: 'pt',
      translationScope: 'nt-only',
      defaultFullPtTranslationId: 'bible-api:blivre',
    });
    expect(dayWithBlivreFallback.readings[0].passage.translationId).toBe('bible-api:blivre');
    expect(dayWithBlivreFallback.readings[1].passage.translationId).toBe('bible-api:blt');

    // 3. When fallback itself fails, propagates AppError
    const fallbackError = new AppError({
      code: 'UNAVAILABLE',
      message: 'Fallback unavailable',
      retryable: true,
    });
    const failingFallbackService = createLiturgyService({
      liturgyProvider,
      bibleProviders: {
        'bible-api': bibleApiProvider,
        'api-bible': {
          ...apiBibleProvider,
          getChapter: vi.fn().mockRejectedValue(fallbackError),
        },
      },
      localPdProvider,
    });

    await expect(
      failingFallbackService.loadDay('2026-12-20', 'bible-api:blt', {
        language: 'pt',
        defaultFullPtTranslationId: API_BIBLE_NTLH_TRANSLATION_ID,
      }),
    ).rejects.toBe(fallbackError);
  });

  it('loads deuterocanonical readings from local-pd:matos-soares and falls back to full PT default for protocanonical readings (E05-REQ-15)', async () => {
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
          {
            slot: 'gospel',
            label: 'Evangelho',
            bookId: 'JHN',
            ranges: [{ chapter: 3, startVerse: 16, endVerse: 16 }],
            referenceLabel: 'Jo 3,16',
          },
        ]),
      ),
    };

    const localPdProvider: BibleProvider = {
      source: 'local-pd',
      listTranslations: vi.fn().mockResolvedValue([]),
      getBooks: vi.fn().mockResolvedValue([]),
      getChapter: vi.fn(async (_raw, bookId, chapter) => {
        if (bookId !== 'WIS') {
          throw new AppError({
            code: 'NOT_FOUND',
            message: 'Livro protocanônico não está no acervo local.',
            retryable: false,
          });
        }
        return {
          ...makePassage(bookId, chapter, 10, MATOS_SOARES_TRANSLATION_ID),
          attribution: MATOS_SOARES_ATTRIBUTION,
        };
      }),
    };

    const apiBibleProvider: BibleProvider = {
      source: 'api-bible',
      listTranslations: vi.fn().mockResolvedValue([]),
      getBooks: vi.fn().mockResolvedValue([]),
      getChapter: vi.fn(async (_raw, bookId, chapter) => ({
        ...makePassage(bookId, chapter, 20, API_BIBLE_NTLH_TRANSLATION_ID),
        translationName: 'Nova Tradução na Linguagem de Hoje',
        attribution: '© Sociedade Bíblica do Brasil',
      })),
    };

    const service = createLiturgyService({
      liturgyProvider,
      bibleProviders: {
        'local-pd': localPdProvider,
        'api-bible': apiBibleProvider,
      },
      localPdProvider,
    });

    const day = await service.loadDay('2026-11-02', MATOS_SOARES_TRANSLATION_ID, {
      language: 'pt',
      translationScope: 'partial',
      defaultFullPtTranslationId: API_BIBLE_NTLH_TRANSLATION_ID,
    });

    expect(day.readings[0].passage.translationId).toBe(MATOS_SOARES_TRANSLATION_ID);
    expect(day.readings[0].attribution).toBe(MATOS_SOARES_ATTRIBUTION);
    expect(day.readings[0].usedFallbackPd).toBe(false);

    expect(day.readings[1].passage.translationId).toBe(API_BIBLE_NTLH_TRANSLATION_ID);
    expect(day.readings[1].attribution).toBe('© Sociedade Bíblica do Brasil');
    expect(day.readings[1].usedFallbackPd).toBe(false);
  });
});
