import { describe, expect, it } from 'vitest';
import type { Passage } from '../../bible/types';
import { AppError } from '../../shared/app-error';
import { trimPassageByRanges } from '../trim-passage';

function makeChapter(chapter: number, verseNumbers: number[], bookId: 'PSA' | 'ISA' = 'PSA'): Passage {
  return {
    translationId: 'bible-api:blivre',
    translationName: 'Bíblia Livre',
    language: 'pt',
    bookId,
    bookName: bookId === 'PSA' ? 'Salmos' : 'Isaías',
    chapter,
    verses: verseNumbers.map((n) => ({ number: n, text: `Cap ${chapter} Verso ${n}` })),
    scope: { kind: 'chapter' },
    referenceLabel: `${bookId} ${chapter}`,
  };
}

describe('trimPassageByRanges', () => {
  it('trims discontinuous ranges preserving order and scope.kind === verses', () => {
    const chapters = new Map<number, Passage>([[22, makeChapter(22, [1, 2, 3, 4, 5, 6, 7])]]);
    const trimmed = trimPassageByRanges(
      chapters,
      [
        { chapter: 22, startVerse: 1, endVerse: 3 },
        { chapter: 22, startVerse: 4, endVerse: 4 },
        { chapter: 22, startVerse: 6, endVerse: 6 },
      ],
      'Sl 22,1-3.4.6',
    );

    expect(trimmed.scope).toEqual({ kind: 'verses', numbers: [1, 2, 3, 4, 6] });
    expect(trimmed.verses.map((v) => v.number)).toEqual([1, 2, 3, 4, 6]);
    expect(trimmed.referenceLabel).toBe('Sl 22,1-3.4.6');
  });

  it('combines multi-chapter ranges in order and deduplicates overlapping entries', () => {
    const chapters = new Map<number, Passage>([
      [52, makeChapter(52, [12, 13, 14, 15], 'ISA')],
      [53, makeChapter(53, [1, 2, 3], 'ISA')],
    ]);

    const trimmed = trimPassageByRanges(
      chapters,
      [
        { chapter: 52, startVerse: 13, endVerse: 15 },
        { chapter: 52, startVerse: 15, endVerse: 15 },
        { chapter: 53, startVerse: 1, endVerse: 2 },
      ],
      'Is 52,13—53,2',
    );

    expect(trimmed.chapter).toBe(52);
    expect(trimmed.verses.map((v) => v.text)).toEqual([
      'Cap 52 Verso 13',
      'Cap 52 Verso 14',
      'Cap 52 Verso 15',
      'Cap 53 Verso 1',
      'Cap 53 Verso 2',
    ]);
    expect(trimmed.scope).toEqual({ kind: 'verses', numbers: [13, 14, 15, 1, 2] });
  });

  it('throws AppError(NOT_FOUND) when a chapter referenced in multi-chapter ranges is missing', () => {
    const chapters = new Map<number, Passage>([[52, makeChapter(52, [13, 14, 15], 'ISA')]]);
    try {
      trimPassageByRanges(
        chapters,
        [
          { chapter: 52, startVerse: 13, endVerse: 14 },
          { chapter: 53, startVerse: 1, endVerse: 2 },
        ],
        'Is 52,13—53,2',
      );
      expect.unreachable('Expected NOT_FOUND error for missing chapter');
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe('NOT_FOUND');
    }
  });

  it('throws AppError(NOT_FOUND) when no requested verses exist in the chapter', () => {
    const chapters = new Map<number, Passage>([[1, makeChapter(1, [1, 2])]]);
    try {
      trimPassageByRanges(chapters, [{ chapter: 1, startVerse: 9, endVerse: 12 }], 'Sl 1,9-12');
      expect.unreachable('Expected NOT_FOUND error');
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe('NOT_FOUND');
    }
  });
});
