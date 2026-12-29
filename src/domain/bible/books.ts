import type { BibleBook, TranslationScope, UsfmBookId } from './types.js';

export const CANONICAL_BIBLE_BOOKS: readonly BibleBook[] = [
  // Antigo Testamento (46 livros: 39 protocanônicos + 7 deuterocanônicos)
  { id: 'GEN', name: 'Gênesis', testament: 'AT', canon: 'proto', chapters: 50 },
  { id: 'EXO', name: 'Êxodo', testament: 'AT', canon: 'proto', chapters: 40 },
  { id: 'LEV', name: 'Levítico', testament: 'AT', canon: 'proto', chapters: 27 },
  { id: 'NUM', name: 'Números', testament: 'AT', canon: 'proto', chapters: 36 },
  { id: 'DEU', name: 'Deuteronômio', testament: 'AT', canon: 'proto', chapters: 34 },
  { id: 'JOS', name: 'Josué', testament: 'AT', canon: 'proto', chapters: 24 },
  { id: 'JDG', name: 'Juízes', testament: 'AT', canon: 'proto', chapters: 21 },
  { id: 'RUT', name: 'Rute', testament: 'AT', canon: 'proto', chapters: 4 },
  { id: '1SA', name: '1 Samuel', testament: 'AT', canon: 'proto', chapters: 31 },
  { id: '2SA', name: '2 Samuel', testament: 'AT', canon: 'proto', chapters: 24 },
  { id: '1KI', name: '1 Reis', testament: 'AT', canon: 'proto', chapters: 22 },
  { id: '2KI', name: '2 Reis', testament: 'AT', canon: 'proto', chapters: 25 },
  { id: '1CH', name: '1 Crônicas', testament: 'AT', canon: 'proto', chapters: 29 },
  { id: '2CH', name: '2 Crônicas', testament: 'AT', canon: 'proto', chapters: 36 },
  { id: 'EZR', name: 'Esdras', testament: 'AT', canon: 'proto', chapters: 10 },
  { id: 'NEH', name: 'Neemias', testament: 'AT', canon: 'proto', chapters: 13 },
  { id: 'TOB', name: 'Tobias', testament: 'AT', canon: 'deutero', chapters: 14 },
  { id: 'JDT', name: 'Judite', testament: 'AT', canon: 'deutero', chapters: 16 },
  { id: 'EST', name: 'Ester', testament: 'AT', canon: 'proto', chapters: 10 },
  { id: '1MA', name: '1 Macabeus', testament: 'AT', canon: 'deutero', chapters: 16 },
  { id: '2MA', name: '2 Macabeus', testament: 'AT', canon: 'deutero', chapters: 15 },
  { id: 'JOB', name: 'Jó', testament: 'AT', canon: 'proto', chapters: 42 },
  { id: 'PSA', name: 'Salmos', testament: 'AT', canon: 'proto', chapters: 150 },
  { id: 'PRO', name: 'Provérbios', testament: 'AT', canon: 'proto', chapters: 31 },
  { id: 'ECC', name: 'Eclesiastes', testament: 'AT', canon: 'proto', chapters: 12 },
  { id: 'SNG', name: 'Cântico dos Cânticos', testament: 'AT', canon: 'proto', chapters: 8 },
  { id: 'WIS', name: 'Sabedoria', testament: 'AT', canon: 'deutero', chapters: 19 },
  { id: 'SIR', name: 'Eclesiástico', testament: 'AT', canon: 'deutero', chapters: 51 },
  { id: 'ISA', name: 'Isaías', testament: 'AT', canon: 'proto', chapters: 66 },
  { id: 'JER', name: 'Jeremias', testament: 'AT', canon: 'proto', chapters: 52 },
  { id: 'LAM', name: 'Lamentações', testament: 'AT', canon: 'proto', chapters: 5 },
  { id: 'BAR', name: 'Baruc', testament: 'AT', canon: 'deutero', chapters: 6 },
  { id: 'EZK', name: 'Ezequiel', testament: 'AT', canon: 'proto', chapters: 48 },
  { id: 'DAN', name: 'Daniel', testament: 'AT', canon: 'proto', chapters: 12 },
  { id: 'HOS', name: 'Oseias', testament: 'AT', canon: 'proto', chapters: 14 },
  { id: 'JOL', name: 'Joel', testament: 'AT', canon: 'proto', chapters: 3 },
  { id: 'AMO', name: 'Amós', testament: 'AT', canon: 'proto', chapters: 9 },
  { id: 'OBA', name: 'Abdias', testament: 'AT', canon: 'proto', chapters: 1 },
  { id: 'JON', name: 'Jonas', testament: 'AT', canon: 'proto', chapters: 4 },
  { id: 'MIC', name: 'Miqueias', testament: 'AT', canon: 'proto', chapters: 7 },
  { id: 'NAM', name: 'Naum', testament: 'AT', canon: 'proto', chapters: 3 },
  { id: 'HAB', name: 'Habacuc', testament: 'AT', canon: 'proto', chapters: 3 },
  { id: 'ZEP', name: 'Sofonias', testament: 'AT', canon: 'proto', chapters: 3 },
  { id: 'HAG', name: 'Ageu', testament: 'AT', canon: 'proto', chapters: 2 },
  { id: 'ZEC', name: 'Zacarias', testament: 'AT', canon: 'proto', chapters: 14 },
  { id: 'MAL', name: 'Malaquias', testament: 'AT', canon: 'proto', chapters: 4 },

  // Novo Testamento (27 livros protocanônicos)
  { id: 'MAT', name: 'Mateus', testament: 'NT', canon: 'proto', chapters: 28 },
  { id: 'MRK', name: 'Marcos', testament: 'NT', canon: 'proto', chapters: 16 },
  { id: 'LUK', name: 'Lucas', testament: 'NT', canon: 'proto', chapters: 24 },
  { id: 'JHN', name: 'João', testament: 'NT', canon: 'proto', chapters: 21 },
  { id: 'ACT', name: 'Atos', testament: 'NT', canon: 'proto', chapters: 28 },
  { id: 'ROM', name: 'Romanos', testament: 'NT', canon: 'proto', chapters: 16 },
  { id: '1CO', name: '1 Coríntios', testament: 'NT', canon: 'proto', chapters: 16 },
  { id: '2CO', name: '2 Coríntios', testament: 'NT', canon: 'proto', chapters: 13 },
  { id: 'GAL', name: 'Gálatas', testament: 'NT', canon: 'proto', chapters: 6 },
  { id: 'EPH', name: 'Efésios', testament: 'NT', canon: 'proto', chapters: 6 },
  { id: 'PHP', name: 'Filipenses', testament: 'NT', canon: 'proto', chapters: 4 },
  { id: 'COL', name: 'Colossenses', testament: 'NT', canon: 'proto', chapters: 4 },
  { id: '1TH', name: '1 Tessalonicenses', testament: 'NT', canon: 'proto', chapters: 5 },
  { id: '2TH', name: '2 Tessalonicenses', testament: 'NT', canon: 'proto', chapters: 3 },
  { id: '1TI', name: '1 Timóteo', testament: 'NT', canon: 'proto', chapters: 6 },
  { id: '2TI', name: '2 Timóteo', testament: 'NT', canon: 'proto', chapters: 4 },
  { id: 'TIT', name: 'Tito', testament: 'NT', canon: 'proto', chapters: 3 },
  { id: 'PHM', name: 'Filemom', testament: 'NT', canon: 'proto', chapters: 1 },
  { id: 'HEB', name: 'Hebreus', testament: 'NT', canon: 'proto', chapters: 13 },
  { id: 'JAS', name: 'Tiago', testament: 'NT', canon: 'proto', chapters: 5 },
  { id: '1PE', name: '1 Pedro', testament: 'NT', canon: 'proto', chapters: 5 },
  { id: '2PE', name: '2 Pedro', testament: 'NT', canon: 'proto', chapters: 3 },
  { id: '1JN', name: '1 João', testament: 'NT', canon: 'proto', chapters: 5 },
  { id: '2JN', name: '2 João', testament: 'NT', canon: 'proto', chapters: 1 },
  { id: '3JN', name: '3 João', testament: 'NT', canon: 'proto', chapters: 1 },
  { id: 'JUD', name: 'Judas', testament: 'NT', canon: 'proto', chapters: 1 },
  { id: 'REV', name: 'Apocalipse', testament: 'NT', canon: 'proto', chapters: 22 },
];

const BOOK_BY_ID: ReadonlyMap<UsfmBookId, BibleBook> = new Map(
  CANONICAL_BIBLE_BOOKS.map((book) => [book.id, book]),
);

export const CANONICAL_BOOK_IDS: ReadonlySet<UsfmBookId> = new Set(BOOK_BY_ID.keys());

export function isUsfmBookId(value: unknown): value is UsfmBookId {
  return typeof value === 'string' && CANONICAL_BOOK_IDS.has(value as UsfmBookId);
}

export function getBookById(id: UsfmBookId): BibleBook | undefined {
  return BOOK_BY_ID.get(id);
}

export function getBooksForScope(scope: TranslationScope): readonly BibleBook[] {
  switch (scope) {
    case 'nt-only':
      return CANONICAL_BIBLE_BOOKS.filter((book) => book.testament === 'NT');
    case 'with-deutero':
      return CANONICAL_BIBLE_BOOKS;
    case 'full':
      return CANONICAL_BIBLE_BOOKS.filter((book) => book.canon === 'proto');
    case 'partial':
      return [];
  }
}
