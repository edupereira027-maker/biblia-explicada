import { describe, expect, it, vi } from 'vitest';
import { createHelloAoProvider } from '../helloao-provider';

describe('createHelloAoProvider', () => {
  it('filtra traduções por/spa/eng com licença aberta verificada e ao menos 27 livros', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          translations: [
            {
              id: 'por_blj',
              name: 'Bíblia Livre',
              language: 'por',
              numberOfBooks: 66,
              license: {
                attribution: 'required',
                commercialUse: 'allowed',
                derivatives: 'allowed',
                copyleft: false,
                publicDomain: false,
              },
              licenseUrl: 'https://ebible.org/Scriptures/details.php?id=porbr2018',
            },
            {
              id: 'por_bsl',
              name: 'Bíblia com Deuterocanônicos',
              language: 'por',
              numberOfBooks: 73,
              license: {
                attribution: 'not-required',
                commercialUse: 'allowed',
                derivatives: 'allowed',
                copyleft: false,
                publicDomain: true,
              },
              licenseUrl: 'https://ebible.org/Scriptures/details.php?id=porbrbsl',
            },
            {
              id: 'por_blt',
              name: 'NT Livre',
              language: 'por',
              numberOfBooks: 27,
              license: {
                attribution: 'required',
                commercialUse: 'allowed',
                derivatives: 'allowed',
                copyleft: true,
                publicDomain: false,
              },
              licenseUrl: 'javascript:alert(1)',
            },
            {
              id: 'eng_cc0',
              name: 'English CC0',
              language: 'eng',
              numberOfBooks: 66,
              license: {
                attribution: 'not-required',
                commercialUse: 'allowed',
                derivatives: 'allowed',
                copyleft: false,
                publicDomain: false,
              },
            },
            {
              id: 'eng_emtv',
              name: 'Restrita Comercial',
              language: 'eng',
              numberOfBooks: 66,
              license: {
                attribution: 'required',
                commercialUse: 'not-allowed',
                derivatives: 'allowed',
                copyleft: false,
                publicDomain: false,
              },
            },
            {
              id: 'eng_nd',
              name: 'Sem Derivadas',
              language: 'eng',
              numberOfBooks: 66,
              license: {
                attribution: 'required',
                commercialUse: 'allowed',
                derivatives: 'not-allowed',
                copyleft: false,
                publicDomain: false,
              },
            },
            {
              id: 'eng_missing',
              name: 'Sem Licença',
              language: 'eng',
              numberOfBooks: 66,
            },
            {
              id: 'eng_incomplete_obj',
              name: 'Objeto Incompleto',
              language: 'eng',
              numberOfBooks: 66,
              license: {
                attribution: 'required',
                commercialUse: 'allowed',
                derivatives: 'allowed',
                publicDomain: false,
              },
            },
            {
              id: 'eng_missing_flags',
              name: 'Sem Flags Comerciais',
              language: 'eng',
              numberOfBooks: 66,
              license: {
                attribution: 'required',
                copyleft: false,
                publicDomain: false,
              },
            },
            {
              id: 'eng_partial',
              name: 'Apenas Salmos',
              language: 'eng',
              numberOfBooks: 12,
              license: 'Public Domain',
            },
            {
              id: 'eng_forty',
              name: 'Forty Books Bible',
              language: 'eng',
              numberOfBooks: 40,
              license: 'Public Domain',
            },
            {
              id: 'spa_r09',
              name: 'Reina Valera 1909',
              language: 'spa',
              numberOfBooks: 66,
              license: 'Public Domain',
            },
            {
              id: 'deu_lut',
              name: 'Luther',
              language: 'deu',
              numberOfBooks: 66,
              license: 'Public Domain',
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const provider = createHelloAoProvider({ fetchImpl: fetchMock });
    const translations = await provider.listTranslations();

    expect(translations.map((t) => t.id)).toEqual([
      'helloao:por_blj',
      'helloao:por_bsl',
      'helloao:por_blt',
      'helloao:eng_cc0',
      'helloao:eng_forty',
      'helloao:spa_r09',
    ]);
    expect(translations[0]).toMatchObject({
      scope: 'full',
      license: 'CC BY',
      requiresAttribution: true,
      licenseUrl: 'https://ebible.org/Scriptures/details.php?id=porbr2018',
      attribution: 'Bíblia Livre (CC BY)',
    });
    expect(translations[1]).toMatchObject({
      scope: 'with-deutero',
      license: 'Domínio público',
      requiresAttribution: false,
    });
    expect(translations[2]).toMatchObject({
      scope: 'nt-only',
      license: 'CC BY-SA',
      requiresAttribution: true,
      licenseUrl: undefined,
    });
    expect(translations[3]).toMatchObject({
      scope: 'full',
      license: 'CC0',
      requiresAttribution: false,
    });
    expect(translations[4]).toMatchObject({
      scope: 'partial',
      license: 'Domínio público',
      requiresAttribution: false,
    });
  });

  it('normaliza capítulo removendo notas de rodapé e preservando texto limpo', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          translation: { id: 'por_blj', name: 'Bíblia Livre', language: 'por' },
          chapter: {
            number: 15,
            content: [
              { type: 'line_break' },
              {
                type: 'verse',
                number: 1,
                content: ['Eu sou', { noteId: 12 }, { text: 'a videira verdadeira.' }],
              },
              {
                type: 'verse',
                number: 2,
                content: ['Todo ramo', { lineBreak: true }, 'que dá fruto.'],
              },
              {
                type: 'verse',
                number: 3,
                content: ['Vós já estais limpos', { noteId: 4 }, ',', 'pela palavra', { noteId: 5 }, '.'],
              },
            ],
          },
        }),
        { status: 200 },
      ),
    );

    const provider = createHelloAoProvider({ fetchImpl: fetchMock });
    const passage = await provider.getChapter('por_blj', 'JHN', 15);

    expect(passage.translationId).toBe('helloao:por_blj');
    expect(passage.bookName).toBe('João');
    expect(passage.referenceLabel).toBe('João 15');
    expect(passage.verses).toEqual([
      { number: 1, text: 'Eu sou a videira verdadeira.' },
      { number: 2, text: 'Todo ramo que dá fruto.' },
      { number: 3, text: 'Vós já estais limpos, pela palavra.' },
    ]);
  });

  it('converte books.json para BibleBook canônicos', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          books: [
            { id: 'TOB', name: 'Tobias', numberOfChapters: 14 },
            { id: 'JHN', name: 'John', numberOfChapters: 21 },
            { id: 'UNKNOWN', name: 'Ignored', numberOfChapters: 2 },
          ],
        }),
        { status: 200 },
      ),
    );

    const provider = createHelloAoProvider({ fetchImpl: fetchMock });
    const books = await provider.getBooks('por_bsl');

    expect(books).toHaveLength(2);
    expect(books[0].id).toBe('TOB');
    expect(books[0].canon).toBe('deutero');
    expect(books[1].name).toBe('João');
  });

  it('lança AppError(UNAVAILABLE) quando books.json retorna vazio ou apenas IDs desconhecidos', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          books: [{ id: 'UNKNOWN', name: 'Ignored', numberOfChapters: 2 }],
        }),
        { status: 200 },
      ),
    );

    const provider = createHelloAoProvider({ fetchImpl: fetchMock });
    await expect(provider.getBooks('por_bsl')).rejects.toMatchObject({
      code: 'UNAVAILABLE',
      retryable: true,
    });
  });

  it('repassa AbortError nativo quando requisição é abortada', async () => {
    const controller = new AbortController();
    const abortError = new DOMException('Aborted', 'AbortError');
    controller.abort();

    const provider = createHelloAoProvider({
      fetchImpl: vi.fn<typeof fetch>().mockRejectedValue(abortError),
    });

    await expect(provider.getChapter('por_blj', 'JHN', 1, controller.signal)).rejects.toBe(
      abortError,
    );
  });
});
