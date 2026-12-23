import { describe, expect, it } from 'vitest';
import { AppError } from '../../shared/app-error';
import {
  computeEasterUtcMs,
  computeFirstAdventUtcMs,
  getSundayCycle,
  getWeekdayCycle,
  resolveOrdoDay,
} from '../ordo';

function utcMsToIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

describe('liturgy ordo', () => {
  it('computes Easter Sunday via Meeus/Jones/Butcher accurately', () => {
    expect(utcMsToIso(computeEasterUtcMs(2025))).toBe('2025-04-20');
    expect(utcMsToIso(computeEasterUtcMs(2026))).toBe('2026-04-05');
    expect(utcMsToIso(computeEasterUtcMs(2027))).toBe('2027-03-28');
    expect(utcMsToIso(computeEasterUtcMs(2028))).toBe('2028-04-16');
  });

  it('computes 1st Sunday of Advent accurately', () => {
    expect(utcMsToIso(computeFirstAdventUtcMs(2025))).toBe('2025-11-30');
    expect(utcMsToIso(computeFirstAdventUtcMs(2026))).toBe('2026-11-29');
    expect(utcMsToIso(computeFirstAdventUtcMs(2027))).toBe('2027-11-28');
  });

  it('computes Sunday A/B/C and weekday I/II cycles correctly', () => {
    expect(getSundayCycle(2026)).toBe('A');
    expect(getSundayCycle(2027)).toBe('B');
    expect(getSundayCycle(2028)).toBe('C');

    expect(getWeekdayCycle(2025)).toBe('I');
    expect(getWeekdayCycle(2026)).toBe('II');
    expect(getWeekdayCycle(2027)).toBe('I');
  });

  it('resolves ordinary weekday 2026-06-16 with green color and 3-reading schedule', () => {
    const info = resolveOrdoDay('2026-06-16');
    expect(info.season).toBe('ordinary');
    expect(info.color).toBe('green');
    expect(info.sundayCycle).toBe('A');
    expect(info.weekdayCycle).toBe('II');
    expect(info.isSunday).toBe(false);
    expect(info.hasSecondReading).toBe(false);
    expect(info.weekNumber).toBe(11);
  });

  it('resolves key 2026 movable feasts accurately', () => {
    const ash = resolveOrdoDay('2026-02-18');
    expect(ash.season).toBe('lent');
    expect(ash.color).toBe('purple');
    expect(ash.solemnityKey).toBe('ash-wednesday');
    expect(ash.hasSecondReading).toBe(false);

    const easter = resolveOrdoDay('2026-04-05');
    expect(easter.season).toBe('easter');
    expect(easter.color).toBe('white');
    expect(easter.solemnityKey).toBe('easter-sunday');
    expect(easter.hasSecondReading).toBe(true);

    const corpus = resolveOrdoDay('2026-06-04');
    expect(corpus.season).toBe('ordinary');
    expect(corpus.color).toBe('white');
    expect(corpus.solemnityKey).toBe('corpus-christi');
    expect(corpus.hasSecondReading).toBe(true);

    const advent1 = resolveOrdoDay('2026-11-29');
    expect(advent1.season).toBe('advent');
    expect(advent1.color).toBe('purple');
    expect(advent1.sundayCycle).toBe('B'); // New liturgical year 2027 begins
    expect(advent1.weekdayCycle).toBe('I');
    expect(advent1.hasSecondReading).toBe(true);
  });

  it('resolves Brazilian national solemnities and rose Sundays', () => {
    const aparecida = resolveOrdoDay('2026-10-12');
    expect(aparecida.title).toContain('Nossa Senhora Aparecida');
    expect(aparecida.color).toBe('white');
    expect(aparecida.hasSecondReading).toBe(true);

    const gaudete = resolveOrdoDay('2026-12-13');
    expect(gaudete.season).toBe('advent');
    expect(gaudete.color).toBe('rose');
  });

  it('throws AppError(PARSE_ERROR) for malformed or nonexistent ISO dates', () => {
    for (const invalid of ['16-06-2026', '2026-02-30', 'not-a-date', '2026-13-01']) {
      try {
        resolveOrdoDay(invalid);
        expect.unreachable(`Expected error for ${invalid}`);
      } catch (error) {
        expect(error).toBeInstanceOf(AppError);
        expect((error as AppError).code).toBe('PARSE_ERROR');
      }
    }
  });
});
