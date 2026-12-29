import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  normalizeBookPayload,
  normalizeOrthographyAo90,
  validateLectionaryCoverage,
} from '../../../../scripts/fetch-pd-deutero.mjs';
import { CANONICAL_BIBLE_BOOKS, getBookById } from '../../../domain/bible/books';
import type { UsfmBookId } from '../../../domain/bible/types';
import { trimPassageByRanges } from '../../../domain/liturgy/trim-passage';
import type { LiturgicalReadingRef } from '../../../domain/liturgy/types';
import { AppError } from '../../../domain/shared/app-error';
import {
  LOCAL_PD_DEUTERO_BOOK_IDS,
  LocalPdBibleProvider,
  MATOS_SOARES_ATTRIBUTION,
  MATOS_SOARES_LICENSE,
  MATOS_SOARES_LICENSE_URL,
  MATOS_SOARES_RAW_ID,
  MATOS_SOARES_TRANSLATION_ID,
  MATOS_SOARES_TRANSLATION_NAME,
} from '../local-pd-bible-provider';

const WIS_ASSET = {
  version: 1,
  translationId: MATOS_SOARES_TRANSLATION_ID,
  translationName: MATOS_SOARES_TRANSLATION_NAME,
  language: 'pt',
  license: MATOS_SOARES_LICENSE,
  attribution: MATOS_SOARES_ATTRIBUTION,
  bookId: 'WIS',
  bookName: 'Sabedoria',
  chapters: {
    '1': [
      { number: 1, text: 'Amai a justiça, vós os que julgais a terra.' },
      { number: 2, text: 'Porque ele é achado pelos que o não tentam.' },
    ],
  },
};

function makeJsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('LocalPdBibleProvider', () => {
  it('lists Pe. Matos Soares CC0-1.0 translation and 7 deuterocanonical books', async () => {
    const provider = new LocalPdBibleProvider();
    const translations = await provider.listTranslations();
    expect(translations).toHaveLength(1);
    expect(translations[0]).toMatchObject({
      id: MATOS_SOARES_TRANSLATION_ID,
      source: 'local-pd',
      rawId: MATOS_SOARES_RAW_ID,
      language: 'pt',
      name: MATOS_SOARES_TRANSLATION_NAME,
      license: MATOS_SOARES_LICENSE,
      licenseUrl: MATOS_SOARES_LICENSE_URL,
      requiresAttribution: false,
      attribution: MATOS_SOARES_ATTRIBUTION,
      bookCount: 7,
    });

    const books = await provider.getBooks(MATOS_SOARES_RAW_ID);
    expect(books.map((b) => b.id).sort()).toEqual(
      ['1MA', '2MA', 'BAR', 'JDT', 'SIR', 'TOB', 'WIS'].sort(),
    );
  });

  it('loads and caches a deuterocanonical chapter from /pd-bible/pt/{BOOK_ID}.json', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeJsonResponse(WIS_ASSET));

    const provider = new LocalPdBibleProvider({ fetchImpl: fetchMock });
    const first = await provider.getChapter(MATOS_SOARES_RAW_ID, 'WIS', 1);
    const second = await provider.getChapter(MATOS_SOARES_RAW_ID, 'WIS', 1);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/pd-bible/pt/WIS.json');
    expect(first.translationId).toBe(MATOS_SOARES_TRANSLATION_ID);
    expect(first.translationName).toBe(MATOS_SOARES_TRANSLATION_NAME);
    expect(first.bookId).toBe('WIS');
    expect(first.attribution).toBe(MATOS_SOARES_ATTRIBUTION);
    expect(first.verses).toHaveLength(2);
    expect(second.verses[0].text).toContain('Amai a justiça');
  });

  it('deduplicates concurrent fetches for the same deuterocanonical book', async () => {
    const assetWithTwoChapters = {
      ...WIS_ASSET,
      chapters: {
        ...WIS_ASSET.chapters,
        '2': [{ number: 1, text: 'Disseram entre si, pensando mal.' }],
      },
    };
    const fetchMock = vi.fn().mockResolvedValue(makeJsonResponse(assetWithTwoChapters));

    const provider = new LocalPdBibleProvider({ fetchImpl: fetchMock });
    const [ch1, ch2] = await Promise.all([
      provider.getChapter(MATOS_SOARES_RAW_ID, 'WIS', 1),
      provider.getChapter(MATOS_SOARES_RAW_ID, 'WIS', 2),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(ch1.chapter).toBe(1);
    expect(ch2.chapter).toBe(2);
  });

  it('rejects unknown translation ID and protocanonical books without calling fetch', async () => {
    const fetchMock = vi.fn();
    const provider = new LocalPdBibleProvider({ fetchImpl: fetchMock });

    await expect(provider.getBooks('figueiredo')).rejects.toMatchObject({
      name: 'AppError',
      code: 'NOT_FOUND',
      retryable: false,
    });
    await expect(provider.getChapter('figueiredo', 'WIS', 1)).rejects.toMatchObject({
      name: 'AppError',
      code: 'NOT_FOUND',
      retryable: false,
    });
    await expect(provider.getChapter(MATOS_SOARES_RAW_ID, 'GEN', 1)).rejects.toMatchObject({
      name: 'AppError',
      code: 'NOT_FOUND',
      retryable: false,
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps 404 responses to AppError(NOT_FOUND)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('Not found', { status: 404 }));
    const provider = new LocalPdBibleProvider({ fetchImpl: fetchMock });

    await expect(provider.getChapter(MATOS_SOARES_RAW_ID, 'TOB', 1)).rejects.toMatchObject({
      name: 'AppError',
      code: 'NOT_FOUND',
      retryable: false,
    });
  });

  it('propagates AbortError when signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const provider = new LocalPdBibleProvider();

    await expect(
      provider.getChapter(MATOS_SOARES_RAW_ID, 'WIS', 1, controller.signal),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  describe('strict asset validation fail-fast (E05-REQ-04)', () => {
    const invalidPayloads: Array<{ name: string; response: () => Response }> = [
      {
        name: 'malformed JSON',
        response: () => new Response('{ invalid json', { status: 200 }),
      },
      {
        name: 'wrong version (version !== 1)',
        response: () => makeJsonResponse({ ...WIS_ASSET, version: 2 }),
      },
      {
        name: 'wrong translationId',
        response: () => makeJsonResponse({ ...WIS_ASSET, translationId: 'local-pd:figueiredo' }),
      },
      {
        name: 'wrong language (language !== pt)',
        response: () => makeJsonResponse({ ...WIS_ASSET, language: 'es' }),
      },
      {
        name: 'empty license',
        response: () => makeJsonResponse({ ...WIS_ASSET, license: '   ' }),
      },
      {
        name: 'restrictive license',
        response: () => makeJsonResponse({ ...WIS_ASSET, license: 'All Rights Reserved' }),
      },
      {
        name: 'non-commercial license',
        response: () => makeJsonResponse({ ...WIS_ASSET, license: 'CC BY-NC 4.0' }),
      },
      {
        name: 'empty attribution',
        response: () => makeJsonResponse({ ...WIS_ASSET, attribution: '' }),
      },
      {
        name: 'empty chapters object',
        response: () => makeJsonResponse({ ...WIS_ASSET, chapters: {} }),
      },
      {
        name: 'empty chapter verse array',
        response: () => makeJsonResponse({ ...WIS_ASSET, chapters: { '1': [] } }),
      },
      {
        name: 'invalid chapter key',
        response: () =>
          makeJsonResponse({
            ...WIS_ASSET,
            chapters: { '0': [{ number: 1, text: 'Texto' }] },
          }),
      },
      {
        name: 'verse number < 1',
        response: () =>
          makeJsonResponse({
            ...WIS_ASSET,
            chapters: {
              '1': [
                { number: 0, text: 'Versículo inválido' },
                { number: 1, text: 'Versículo válido' },
              ],
            },
          }),
      },
      {
        name: 'non-integer verse number',
        response: () =>
          makeJsonResponse({
            ...WIS_ASSET,
            chapters: { '1': [{ number: 1.5, text: 'Versículo decimal' }] },
          }),
      },
      {
        name: 'empty verse text',
        response: () =>
          makeJsonResponse({
            ...WIS_ASSET,
            chapters: {
              '1': [
                { number: 1, text: 'Texto válido' },
                { number: 2, text: '   ' },
              ],
            },
          }),
      },
      {
        name: 'duplicate verse number',
        response: () =>
          makeJsonResponse({
            ...WIS_ASSET,
            chapters: {
              '1': [
                { number: 1, text: 'Primeira ocorrência' },
                { number: 1, text: 'Duplicado' },
              ],
            },
          }),
      },
      {
        name: 'corrupted verse in another chapter fails entire asset before caching',
        response: () =>
          makeJsonResponse({
            ...WIS_ASSET,
            chapters: {
              '1': [{ number: 1, text: 'Capítulo 1 válido' }],
              '2': [{ number: 1, text: '' }],
            },
          }),
      },
    ];

    for (const testCase of invalidPayloads) {
      it(`rejects ${testCase.name} with AppError(PARSE_ERROR, retryable: false) without caching`, async () => {
        const fetchMock = vi.fn().mockImplementation(async () => testCase.response());
        const provider = new LocalPdBibleProvider({ fetchImpl: fetchMock });

        await expect(provider.getChapter(MATOS_SOARES_RAW_ID, 'WIS', 1)).rejects.toMatchObject({
          name: 'AppError',
          code: 'PARSE_ERROR',
          retryable: false,
        });

        // Second call must hit fetch again (invalid asset was not cached)
        await expect(provider.getChapter(MATOS_SOARES_RAW_ID, 'WIS', 1)).rejects.toBeInstanceOf(
          AppError,
        );
        expect(fetchMock).toHaveBeenCalledTimes(2);
      });
    }
  });
});

describe('AO90 deterministic normalization and ingestion validation', () => {
  it('normalizes trema, differential grave, -êem hiatus and verified silent consonants while preserving pronounced ones', () => {
    expect(
      normalizeOrthographyAo90('Cinqüenta homens tranqüilos com freqüente iniqüidade.'),
    ).toBe('Cinquenta homens tranquilos com frequente iniquidade.');

    expect(normalizeOrthographyAo90('Sòmente ele caminhava sòzinho e pròsperamente.')).toBe(
      'Somente ele caminhava sozinho e prosperamente.',
    );

    expect(
      normalizeOrthographyAo90(
        'Saudaram-se amigàvelmente ao chegar à terra, às nações e àquele lugar.',
      ),
    ).toBe('Saudaram-se amigavelmente ao chegar à terra, às nações e àquele lugar.');

    expect(
      normalizeOrthographyAo90(
        'Do Egipto vieram acções, acção, recto, recta, rectos, rectas e ceptros, excepto o pacto, o facto e os Egípcios.',
      ),
    ).toBe(
      'Do Egito vieram ações, ação, reto, reta, retos, retas e cetros, exceto o pacto, o facto e os Egípcios.',
    );

    expect(normalizeOrthographyAo90('Eles crêem, vêem e dêem testemunho heróico nas assembléias.')).toBe(
      'Eles creem, veem e deem testemunho heroico nas assembleias.',
    );
  });

  it('rejects duplicate verses, empty text and missing chapters in normalizeBookPayload', () => {
    expect(() =>
      normalizeBookPayload('BAR', {
        id: 'BAR',
        chapters: {
          '1': [
            { v: 1, t: 'Texto 1' },
            { v: 1, t: 'Duplicado' },
          ],
        },
      }),
    ).toThrow(/Duplicate verse/i);

    expect(() =>
      normalizeBookPayload('BAR', {
        id: 'BAR',
        chapters: {
          '1': [{ v: 1, t: '   ' }],
        },
      }),
    ).toThrow(/Empty verse text/i);

    expect(() =>
      normalizeBookPayload('BAR', {
        id: 'BAR',
        chapters: {
          '1': [{ v: 1, t: 'Apenas um capítulo' }],
        },
      }),
    ).toThrow(/Chapter count mismatch/i);
  });
});

describe('real public/pd-bible/pt/*.json assets integrity (E05-REQ-01, E05-REQ-02, E05-REQ-04)', () => {
  const pdDir = resolve(process.cwd(), 'public', 'pd-bible', 'pt');
  const lectionaryDir = resolve(process.cwd(), 'src', 'adapters', 'liturgy', 'lectionary');

  function makeFsProvider(): LocalPdBibleProvider {
    return new LocalPdBibleProvider({
      fetchImpl: async (input) => {
        const url = String(input);
        const match = /\/([A-Z0-9]{3})\.json$/.exec(url);
        if (!match) {
          return new Response('Not found', { status: 404 });
        }
        const raw = readFileSync(resolve(pdDir, `${match[1]}.json`), 'utf8');
        return new Response(raw, {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      },
    });
  }

  it('loads all 7 real Pe. Matos Soares JSON assets with canonical chapters and AO90 orthography', async () => {
    const provider = makeFsProvider();
    const assetsById = new Map();

    for (const bookId of LOCAL_PD_DEUTERO_BOOK_IDS) {
      const rawJson = JSON.parse(readFileSync(resolve(pdDir, `${bookId}.json`), 'utf8'));
      assetsById.set(bookId, rawJson);

      const canonical = getBookById(bookId);
      expect(canonical).toBeDefined();
      expect(rawJson.version).toBe(1);
      expect(rawJson.translationId).toBe(MATOS_SOARES_TRANSLATION_ID);
      expect(rawJson.language).toBe('pt');
      expect(rawJson.license).toBe(MATOS_SOARES_LICENSE);
      expect(rawJson.attribution).toBe(MATOS_SOARES_ATTRIBUTION);
      expect(Object.keys(rawJson.chapters)).toHaveLength(canonical!.chapters);

      // Verify LocalPdBibleProvider strict validation accepts the real asset and serves chapter 1
      const ch1 = await provider.getChapter(MATOS_SOARES_RAW_ID, bookId, 1);
      expect(ch1.translationId).toBe(MATOS_SOARES_TRANSLATION_ID);
      expect(ch1.attribution).toBe(MATOS_SOARES_ATTRIBUTION);
      expect(ch1.verses.length).toBeGreaterThan(0);

      // Verify AO90 cleanup across all verses of the book (including mid-word grave accents)
      const allText = Object.values(rawJson.chapters)
        .flat()
        .map((v) => (v as { text: string }).text)
        .join(' ');
      expect(allText).not.toMatch(/[üÜèìòùÈÌÒÙ]/);
      expect(allText).not.toMatch(/(?<=\p{L})[àÀ]/u);
      expect(allText).not.toMatch(/\b(Egipto|acção|acções|recto|recta|rectos|rectas|sòmente)\b/i);
    }

    // Verify validateLectionaryCoverage passes on all 70 deuterocanonical readings
    const { readingsChecked } = await validateLectionaryCoverage(assetsById, lectionaryDir);
    expect(readingsChecked).toBe(70);
  });

  it('rejects missing start or interior verses in sentinel endVerse: 200 lectionary ranges (E05-REQ-04)', async () => {
    const loadAllBooks = () => {
      const map = new Map();
      for (const bookId of LOCAL_PD_DEUTERO_BOOK_IDS) {
        map.set(bookId, JSON.parse(readFileSync(resolve(pdDir, `${bookId}.json`), 'utf8')));
      }
      return map;
    };

    // Missing start verse in SIR 27:30-200
    const missingStartBooks = loadAllBooks();
    const sirStart = missingStartBooks.get('SIR');
    sirStart.chapters['27'] = sirStart.chapters['27'].filter(
      (v: { number: number }) => v.number !== 30,
    );
    await expect(validateLectionaryCoverage(missingStartBooks, lectionaryDir)).rejects.toThrow(
      /missing verse SIR 27:30/i,
    );

    // Missing interior verse in WIS 7:22-200
    const missingInteriorBooks = loadAllBooks();
    const wisInterior = missingInteriorBooks.get('WIS');
    wisInterior.chapters['7'] = wisInterior.chapters['7'].filter(
      (v: { number: number }) => v.number !== 25,
    );
    await expect(validateLectionaryCoverage(missingInteriorBooks, lectionaryDir)).rejects.toThrow(
      /missing verse WIS 7:25/i,
    );
  });

  it('trims all 70 deuterocanonical lectionary readings via LocalPdBibleProvider + trimPassageByRanges', async () => {
    const provider = makeFsProvider();
    const deuteroSet = new Set<UsfmBookId>(
      CANONICAL_BIBLE_BOOKS.filter((b) => b.canon === 'deutero').map((b) => b.id),
    );

    const readings: LiturgicalReadingRef[] = [];
    const visit = (node: unknown) => {
      if (Array.isArray(node)) {
        node.forEach(visit);
      } else if (node && typeof node === 'object') {
        const candidate = node as Record<string, unknown>;
        if (
          typeof candidate.bookId === 'string' &&
          deuteroSet.has(candidate.bookId as UsfmBookId) &&
          Array.isArray(candidate.ranges)
        ) {
          readings.push(candidate as unknown as LiturgicalReadingRef);
        }
        Object.values(candidate).forEach(visit);
      }
    };

    for (const file of readdirSync(lectionaryDir).filter((f) => f.endsWith('.json'))) {
      visit(JSON.parse(readFileSync(resolve(lectionaryDir, file), 'utf8')));
    }

    expect(readings).toHaveLength(70);

    for (const reading of readings) {
      const chapterMap = new Map();
      const chapters = Array.from(new Set(reading.ranges.map((r) => r.chapter)));
      for (const ch of chapters) {
        const passage = await provider.getChapter(MATOS_SOARES_RAW_ID, reading.bookId, ch);
        chapterMap.set(ch, passage);
      }
      const trimmed = trimPassageByRanges(chapterMap, reading.ranges, reading.referenceLabel);
      expect(trimmed.translationId).toBe(MATOS_SOARES_TRANSLATION_ID);
      expect(trimmed.verses.length).toBeGreaterThan(0);
    }
  });
});
