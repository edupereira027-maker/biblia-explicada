import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../../domain/shared/app-error';
import { createBibleApiProvider } from '../bible-api-provider';

describe('createBibleApiProvider', () => {
  it('lista traduções PT/ES/EN e deriva livros localmente por escopo', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          translations: [
            { identifier: 'blivre', name: 'Bíblia Livre', language_code: 'por', license: 'CC BY' },
            { identifier: 'blt', name: 'Bíblia Livre NT', language_code: 'por', license: 'CC BY' },
            { identifier: 'rv1909', name: 'Reina Valera 1909', language_code: 'spa', license: 'PD' },
            { identifier: 'kjv', name: 'King James Version', language_code: 'eng', license: 'PD' },
            { identifier: 'fra', name: 'Ignorada', language_code: 'fra', license: 'PD' },
          ],
        }),
        { status: 200 },
      ),
    );

    const provider = createBibleApiProvider({ fetchImpl: fetchMock });
    const translations = await provider.listTranslations();
    expect(translations.map((t) => t.id)).toEqual([
      'bible-api:blivre',
      'bible-api:blt',
      'bible-api:rv1909',
      'bible-api:kjv',
    ]);
    expect(translations[1].scope).toBe('nt-only');

    const fullBooks = await provider.getBooks('blivre');
    const ntBooks = await provider.getBooks('blt');
    expect(fullBooks).toHaveLength(66);
    expect(ntBooks).toHaveLength(27);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('normaliza capítulo para Passage', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          translation: { identifier: 'blivre', name: 'Bíblia Livre', language_code: 'por' },
          verses: [
            { verse: 1, text: 'No princípio  era o Verbo.\n' },
            { verse: 2, text: '   ' },
            { verse: 3, text: 'Todas as coisas foram feitas por ele.' },
          ],
        }),
        { status: 200 },
      ),
    );

    const provider = createBibleApiProvider({ fetchImpl: fetchMock });
    const passage = await provider.getChapter('blivre', 'JHN', 1);

    expect(passage.translationId).toBe('bible-api:blivre');
    expect(passage.bookName).toBe('João');
    expect(passage.referenceLabel).toBe('João 1');
    expect(passage.verses).toEqual([
      { number: 1, text: 'No princípio era o Verbo.' },
      { number: 3, text: 'Todas as coisas foram feitas por ele.' },
    ]);
  });

  it('mapeia erros HTTP e falha de rede para AppError sem jargão técnico', async () => {
    const statusCases = [
      { status: 404, expected: 'NOT_FOUND' },
      { status: 429, expected: 'RATE_LIMITED' },
      { status: 503, expected: 'UNAVAILABLE' },
    ] as const;

    for (const { status, expected } of statusCases) {
      const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response('', { status }));
      const provider = createBibleApiProvider({ fetchImpl: fetchMock });
      try {
        await provider.getChapter('blivre', 'JHN', 1);
        expect.unreachable('deveria lançar AppError');
      } catch (error) {
        expect(error).toBeInstanceOf(AppError);
        const appError = error as AppError;
        expect(appError.code).toBe(expected);
        expect(appError.message).not.toMatch(/404|429|503|HTTP|JSON|CORS/);
      }
    }

    const netProvider = createBibleApiProvider({
      fetchImpl: vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')),
    });
    await expect(netProvider.getChapter('blivre', 'JHN', 1)).rejects.toMatchObject({
      code: 'NETWORK',
      retryable: true,
    });
  });

  it('lança PARSE_ERROR quando payload não contém versículos', async () => {
    const provider = createBibleApiProvider({
      fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(
        new Response(JSON.stringify({ verses: [] }), { status: 200 }),
      ),
    });

    await expect(provider.getChapter('blivre', 'JHN', 1)).rejects.toMatchObject({
      code: 'PARSE_ERROR',
    });
  });

  it('repassa AbortError nativo quando signal é cancelado', async () => {
    const controller = new AbortController();
    const abortError = new DOMException('Aborted', 'AbortError');
    controller.abort();

    const provider = createBibleApiProvider({
      fetchImpl: vi.fn<typeof fetch>().mockRejectedValue(abortError),
    });

    await expect(provider.getChapter('blivre', 'JHN', 1, controller.signal)).rejects.toBe(
      abortError,
    );
  });
});
