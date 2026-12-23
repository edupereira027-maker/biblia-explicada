import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../domain/shared/app-error';
import {
  FIGUEIREDO_ATTRIBUTION,
  FIGUEIREDO_RAW_ID,
  FIGUEIREDO_TRANSLATION_ID,
  LocalPdBibleProvider,
} from '../local-pd-bible-provider';

const WIS_ASSET = {
  version: 1,
  translationId: FIGUEIREDO_TRANSLATION_ID,
  translationName: 'Bíblia Figueiredo (Toma e Lê)',
  language: 'pt',
  license: 'CC-BY-4.0',
  attribution: FIGUEIREDO_ATTRIBUTION,
  bookId: 'WIS',
  bookName: 'Sabedoria',
  chapters: {
    '1': [
      { number: 1, text: 'Amai a justiça, vós os que julgais a terra.' },
      { number: 2, text: 'Porque ele é achado pelos que o não tentam.' },
    ],
  },
};

describe('LocalPdBibleProvider', () => {
  it('lists Figueiredo CC-BY-4.0 translation and 7 deuterocanonical books', async () => {
    const provider = new LocalPdBibleProvider();
    const translations = await provider.listTranslations();
    expect(translations).toHaveLength(1);
    expect(translations[0].id).toBe(FIGUEIREDO_TRANSLATION_ID);
    expect(translations[0].license).toBe('CC-BY-4.0');
    expect(translations[0].attribution).toBe(FIGUEIREDO_ATTRIBUTION);

    const books = await provider.getBooks(FIGUEIREDO_RAW_ID);
    expect(books.map((b) => b.id).sort()).toEqual(
      ['1MA', '2MA', 'BAR', 'JDT', 'SIR', 'TOB', 'WIS'].sort(),
    );
  });

  it('loads and caches a deuterocanonical chapter from /pd-bible/pt/{BOOK_ID}.json', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(WIS_ASSET), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const provider = new LocalPdBibleProvider({ fetchImpl: fetchMock });
    const first = await provider.getChapter(FIGUEIREDO_RAW_ID, 'WIS', 1);
    const second = await provider.getChapter(FIGUEIREDO_RAW_ID, 'WIS', 1);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/pd-bible/pt/WIS.json');
    expect(first.translationId).toBe(FIGUEIREDO_TRANSLATION_ID);
    expect(first.bookId).toBe('WIS');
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
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(assetWithTwoChapters), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const provider = new LocalPdBibleProvider({ fetchImpl: fetchMock });
    const [ch1, ch2] = await Promise.all([
      provider.getChapter(FIGUEIREDO_RAW_ID, 'WIS', 1),
      provider.getChapter(FIGUEIREDO_RAW_ID, 'WIS', 2),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(ch1.chapter).toBe(1);
    expect(ch2.chapter).toBe(2);
  });

  it('maps 404 responses to AppError(NOT_FOUND) and rejects non-deuterocanonical books', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('Not found', { status: 404 }));
    const provider = new LocalPdBibleProvider({ fetchImpl: fetchMock });

    await expect(provider.getChapter(FIGUEIREDO_RAW_ID, 'TOB', 1)).rejects.toMatchObject({
      name: 'AppError',
      code: 'NOT_FOUND',
    });

    await expect(provider.getChapter(FIGUEIREDO_RAW_ID, 'GEN', 1)).rejects.toBeInstanceOf(AppError);
  });

  it('propagates AbortError when signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const provider = new LocalPdBibleProvider();

    await expect(
      provider.getChapter(FIGUEIREDO_RAW_ID, 'WIS', 1, controller.signal),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});
