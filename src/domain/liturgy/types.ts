import type { Passage, UsfmBookId } from '../bible/types';

export type LiturgicalSeason =
  | 'advent'
  | 'christmas'
  | 'lent'
  | 'triduum'
  | 'easter'
  | 'ordinary';

export type LiturgicalColor = 'green' | 'white' | 'purple' | 'red' | 'rose';

export type LiturgicalReadingSlot =
  | 'first-reading'
  | 'psalm'
  | 'second-reading'
  | 'gospel';

export type SundayCycle = 'A' | 'B' | 'C';
export type WeekdayCycle = 'I' | 'II';

export interface VerseRange {
  readonly chapter: number;
  readonly startVerse: number;
  readonly endVerse: number;
}

export interface LiturgicalReadingRef {
  readonly slot: LiturgicalReadingSlot;
  readonly label: string;
  readonly bookId: UsfmBookId;
  readonly ranges: readonly VerseRange[];
  readonly referenceLabel: string;
  readonly psalmResponse?: string;
}

export interface LiturgicalReading {
  readonly slot: LiturgicalReadingSlot;
  readonly label: string;
  readonly referenceLabel: string;
  readonly psalmResponse?: string;
  readonly passage: Passage;
  readonly usedFallbackPd: boolean;
  readonly attribution?: string;
}

export interface LiturgicalDaySchedule {
  readonly date: string;
  readonly title: string;
  readonly season: LiturgicalSeason;
  readonly color: LiturgicalColor;
  readonly sundayCycle: SundayCycle;
  readonly weekdayCycle: WeekdayCycle;
  readonly readings: readonly LiturgicalReadingRef[];
}

export interface LiturgicalDay {
  readonly date: string;
  readonly title: string;
  readonly season: LiturgicalSeason;
  readonly color: LiturgicalColor;
  readonly readings: readonly LiturgicalReading[];
}

export interface LiturgyProvider {
  getDaySchedule(dateIso: string, signal?: AbortSignal): Promise<LiturgicalDaySchedule>;
}
