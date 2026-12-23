import { resolveOrdoDay } from '../../domain/liturgy/ordo';
import type {
  LiturgicalDaySchedule,
  LiturgicalReadingRef,
  LiturgyProvider,
  SundayCycle,
  WeekdayCycle,
} from '../../domain/liturgy/types';
import { AppError } from '../../domain/shared/app-error';

interface LectionaryTable {
  readonly entries: Readonly<Record<string, readonly LiturgicalReadingRef[]>>;
  readonly fallback?: readonly (readonly LiturgicalReadingRef[])[];
}

function loadSolemnities(): Promise<LectionaryTable> {
  return import('./lectionary/solemnities-br.json').then(
    (mod) => mod.default as unknown as LectionaryTable,
  );
}

function loadYearDates(year: string): Promise<LectionaryTable | null> {
  switch (year) {
    case '2023':
      return import('./lectionary/dates/2023.json').then(
        (mod) => mod.default as unknown as LectionaryTable,
      );
    case '2024':
      return import('./lectionary/dates/2024.json').then(
        (mod) => mod.default as unknown as LectionaryTable,
      );
    case '2025':
      return import('./lectionary/dates/2025.json').then(
        (mod) => mod.default as unknown as LectionaryTable,
      );
    case '2026':
      return import('./lectionary/dates/2026.json').then(
        (mod) => mod.default as unknown as LectionaryTable,
      );
    case '2027':
      return import('./lectionary/dates/2027.json').then(
        (mod) => mod.default as unknown as LectionaryTable,
      );
    default:
      return Promise.resolve(null);
  }
}

function loadSundayTable(cycle: SundayCycle): Promise<LectionaryTable> {
  switch (cycle) {
    case 'A':
      return import('./lectionary/sundays-a.json').then(
        (mod) => mod.default as unknown as LectionaryTable,
      );
    case 'B':
      return import('./lectionary/sundays-b.json').then(
        (mod) => mod.default as unknown as LectionaryTable,
      );
    case 'C':
      return import('./lectionary/sundays-c.json').then(
        (mod) => mod.default as unknown as LectionaryTable,
      );
  }
}

function loadWeekdayTable(cycle: WeekdayCycle): Promise<LectionaryTable> {
  switch (cycle) {
    case 'I':
      return import('./lectionary/weekdays-1.json').then(
        (mod) => mod.default as unknown as LectionaryTable,
      );
    case 'II':
      return import('./lectionary/weekdays-2.json').then(
        (mod) => mod.default as unknown as LectionaryTable,
      );
  }
}

function pickFallbackReadings(
  table: LectionaryTable,
  seed: number,
): readonly LiturgicalReadingRef[] {
  const list = table.fallback;
  if (!list || list.length === 0) {
    throw new AppError({
      code: 'NOT_FOUND',
      message: 'Referências do lecionário indisponíveis para esta data.',
      retryable: false,
    });
  }
  const index = ((seed % list.length) + list.length) % list.length;
  return list[index];
}

export class LocalOrdoLiturgyProvider implements LiturgyProvider {
  async getDaySchedule(dateIso: string, signal?: AbortSignal): Promise<LiturgicalDaySchedule> {
    if (signal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }

    const ordo = resolveOrdoDay(dateIso);
    let readings: readonly LiturgicalReadingRef[] | undefined;

    if (ordo.solemnityKey) {
      const solemnities = await loadSolemnities();
      if (signal?.aborted) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }
      readings = solemnities.entries[ordo.solemnityKey];
    }

    if (!readings && !ordo.hasSecondReading && ordo.lectionaryKey === '12-23') {
      const table = await loadWeekdayTable(ordo.weekdayCycle);
      if (signal?.aborted) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }
      readings = table.entries[ordo.lectionaryKey];
    }

    if (!readings) {
      const yearTable = await loadYearDates(dateIso.slice(0, 4));
      if (signal?.aborted) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }
      readings = yearTable?.entries[dateIso];
    }

    if (!readings) {
      const table = ordo.hasSecondReading
        ? await loadSundayTable(ordo.sundayCycle)
        : await loadWeekdayTable(ordo.weekdayCycle);

      if (signal?.aborted) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }

      const directMatch = table.entries[ordo.lectionaryKey];
      if (directMatch) {
        readings = directMatch;
      } else {
        const seed = ordo.weekNumber * 7 + ordo.dayOfWeek;
        readings = pickFallbackReadings(table, seed);
      }
    }

    return {
      date: ordo.date,
      title: ordo.title,
      season: ordo.season,
      color: ordo.color,
      sundayCycle: ordo.sundayCycle,
      weekdayCycle: ordo.weekdayCycle,
      readings,
    };
  }
}
