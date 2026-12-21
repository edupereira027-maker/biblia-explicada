import { AppError } from '../shared/app-error';
import type { BibleBook, BibleSource, Passage, TranslationId, UsfmBookId } from './types';

const TRANSLATION_ID_PATTERN = /^(bible-api|helloao|local-pd):([a-zA-Z0-9_-]+)$/;

export function isValidTranslationId(value: unknown): value is TranslationId {
  return typeof value === 'string' && TRANSLATION_ID_PATTERN.test(value);
}

export function parseTranslationId(id: TranslationId): { source: BibleSource; rawId: string } {
  const match = TRANSLATION_ID_PATTERN.exec(id);
  if (!match) {
    throw new AppError({
      code: 'PARSE_ERROR',
      message: 'Não foi possível identificar a tradução selecionada.',
      retryable: false,
    });
  }
  return {
    source: match[1] as BibleSource,
    rawId: match[2],
  };
}

function formatCompactVerseNumbers(sortedUnique: readonly number[]): string {
  const ranges: string[] = [];
  let start = sortedUnique[0];
  let end = start;

  for (let i = 1; i < sortedUnique.length; i += 1) {
    const current = sortedUnique[i];
    if (current === end + 1) {
      end = current;
    } else {
      ranges.push(start === end ? `${start}` : `${start}–${end}`);
      start = current;
      end = current;
    }
  }
  ranges.push(start === end ? `${start}` : `${start}–${end}`);
  return ranges.join(', ');
}

export function slicePassage(chapter: Passage, verseNumbers: readonly number[]): Passage {
  const requested = new Set(
    verseNumbers.filter((n) => Number.isInteger(n) && n >= 1),
  );

  const selectedVerses = chapter.verses
    .filter((verse) => requested.has(verse.number))
    .sort((a, b) => a.number - b.number);

  if (selectedVerses.length === 0) {
    throw new AppError({
      code: 'NOT_FOUND',
      message: 'Os versículos selecionados não estão disponíveis neste capítulo.',
      retryable: false,
    });
  }

  const uniqueNumbers: number[] = [];
  for (const verse of selectedVerses) {
    if (uniqueNumbers[uniqueNumbers.length - 1] !== verse.number) {
      uniqueNumbers.push(verse.number);
    }
  }

  return {
    ...chapter,
    verses: selectedVerses,
    scope: { kind: 'verses', numbers: uniqueNumbers },
    referenceLabel: `${chapter.bookName} ${chapter.chapter}:${formatCompactVerseNumbers(uniqueNumbers)}`,
  };
}

export interface ResolvedReference {
  readonly bookId: UsfmBookId;
  readonly chapter: number;
  readonly adjusted: boolean;
  readonly notice?: string;
}

export function resolveValidReference(
  books: readonly BibleBook[],
  desiredBookId: UsfmBookId,
  desiredChapter: number,
): ResolvedReference {
  if (books.length === 0) {
    throw new AppError({
      code: 'NOT_FOUND',
      message: 'Nenhum livro disponível para a tradução selecionada.',
      retryable: false,
    });
  }

  const match = books.find((book) => book.id === desiredBookId);
  if (!match) {
    const fallback = books[0];
    return {
      bookId: fallback.id,
      chapter: 1,
      adjusted: true,
      notice: `O livro selecionado não está disponível nesta tradução. Abrimos ${fallback.name} 1.`,
    };
  }

  if (!Number.isInteger(desiredChapter) || desiredChapter < 1) {
    return {
      bookId: match.id,
      chapter: 1,
      adjusted: true,
      notice: `Ajustamos para ${match.name} 1.`,
    };
  }
  if (desiredChapter > match.chapters) {
    return {
      bookId: match.id,
      chapter: match.chapters,
      adjusted: true,
      notice: `Esta tradução vai até o capítulo ${match.chapters} de ${match.name}.`,
    };
  }

  return {
    bookId: match.id,
    chapter: desiredChapter,
    adjusted: false,
  };
}
