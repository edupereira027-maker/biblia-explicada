import type { Passage, Verse } from '../bible/types';
import { AppError } from '../shared/app-error';
import type { VerseRange } from './types';

export function trimPassageByRanges(
  chapters: ReadonlyMap<number, Passage>,
  ranges: readonly VerseRange[],
  referenceLabel: string,
): Passage {
  if (ranges.length === 0) {
    throw new AppError({
      code: 'PARSE_ERROR',
      message: `Referência litúrgica sem intervalo de versículos: ${referenceLabel}.`,
      retryable: false,
    });
  }

  const firstChapter = chapters.get(ranges[0].chapter) ?? chapters.values().next().value;
  if (!firstChapter) {
    throw new AppError({
      code: 'NOT_FOUND',
      message: `Nenhum capítulo encontrado para ${referenceLabel}.`,
      retryable: false,
    });
  }

  const selectedVerses: Verse[] = [];
  const verseNumbers: number[] = [];
  const seen = new Set<string>();

  for (const range of ranges) {
    const chapterPassage = chapters.get(range.chapter);
    if (!chapterPassage) {
      throw new AppError({
        code: 'NOT_FOUND',
        message: `O capítulo ${range.chapter} de ${referenceLabel} não foi encontrado.`,
        retryable: false,
      });
    }

    const start = Math.min(range.startVerse, range.endVerse);
    const end = Math.max(range.startVerse, range.endVerse);

    const matching = chapterPassage.verses
      .filter((verse) => verse.number >= start && verse.number <= end)
      .sort((a, b) => a.number - b.number);

    for (const verse of matching) {
      const dedupeKey = `${range.chapter}:${verse.number}`;
      if (seen.has(dedupeKey)) {
        continue;
      }
      seen.add(dedupeKey);
      selectedVerses.push(verse);
      verseNumbers.push(verse.number);
    }
  }

  if (selectedVerses.length === 0) {
    throw new AppError({
      code: 'NOT_FOUND',
      message: `Os versículos de ${referenceLabel} não estão disponíveis no capítulo retornado.`,
      retryable: false,
    });
  }

  return {
    ...firstChapter,
    chapter: ranges[0].chapter,
    verses: selectedVerses,
    scope: {
      kind: 'verses',
      numbers: verseNumbers,
    },
    referenceLabel,
  };
}
