import { describe, expect, it, vi } from 'vitest';
import { createHelloAoProvider } from '../helloao-provider';

describe('createHelloAoProvider', () => {
  it('filtra traduções por/spa/eng com ao menos 27 livros', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          translations: [
            { id: 'por_blj', name: 'Bíblia Livre', language: 'por', numberOfBooks: 66 },
            { id: 'por_bsl', name: 'Bíblia com Deuterocanônicos', language: 'por', numberOfBooks: 73 },
            { id: 'por_blt', name: 'NT Livre', language: 'por', numberOfBooks: 27 },
            { id: 'eng_partial', name: 'Apenas Salmos', language: 'eng', numberOfBooks: 1 },
            { id: 'spa_r09', name: 'Reina Valera 1909', language: 'spa', numberOfBooks: 66 },
            { id: 'deu_lut', name: 'Luther', language: 'deu', numberOfBooks: 66 },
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
      'helloao:spa_r09',
    ]);
    expect(translations[1].scope).toBe('with-deutero');
    expect(translations[2].scope).toBe('nt-only');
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
