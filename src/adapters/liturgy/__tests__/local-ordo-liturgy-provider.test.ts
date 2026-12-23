import { describe, expect, it } from 'vitest';
import { LocalOrdoLiturgyProvider } from '../local-ordo-liturgy-provider';

describe('LocalOrdoLiturgyProvider', () => {
  const provider = new LocalOrdoLiturgyProvider();

  it('returns 3 readings for ordinary weekday 2026-06-16', async () => {
    const schedule = await provider.getDaySchedule('2026-06-16');
    expect(schedule.season).toBe('ordinary');
    expect(schedule.color).toBe('green');
    expect(schedule.sundayCycle).toBe('A');
    expect(schedule.weekdayCycle).toBe('II');
    expect(schedule.readings).toHaveLength(3);
    expect(schedule.readings.map((r) => r.slot)).toEqual(['first-reading', 'psalm', 'gospel']);
  });

  it('returns 4 readings for Sundays and movable solemnities', async () => {
    const easter = await provider.getDaySchedule('2026-04-05');
    expect(easter.readings).toHaveLength(4);
    expect(easter.readings.map((r) => r.slot)).toEqual([
      'first-reading',
      'psalm',
      'second-reading',
      'gospel',
    ]);

    const corpus = await provider.getDaySchedule('2026-06-04');
    expect(corpus.color).toBe('white');
    expect(corpus.readings).toHaveLength(4);

    const advent1 = await provider.getDaySchedule('2026-11-29');
    expect(advent1.season).toBe('advent');
    expect(advent1.color).toBe('purple');
    expect(advent1.sundayCycle).toBe('B');
    expect(advent1.readings).toHaveLength(4);
  });

  it('returns 3 readings for Ash Wednesday', async () => {
    const ash = await provider.getDaySchedule('2026-02-18');
    expect(ash.season).toBe('lent');
    expect(ash.color).toBe('purple');
    expect(ash.readings).toHaveLength(3);
  });

  it('returns the exact Advent feria readings for December 23 (2026-12-23)', async () => {
    const schedule = await provider.getDaySchedule('2026-12-23');
    expect(schedule.season).toBe('advent');
    expect(schedule.color).toBe('purple');
    expect(schedule.readings).toHaveLength(3);
    expect(schedule.readings.map((r) => r.referenceLabel)).toEqual([
      'Ml 3,1-4.23-24',
      'Sl 24(25),4-5ab.8-9.10 e 14',
      'Lc 1,57-66',
    ]);
    expect(schedule.readings[1].psalmResponse).toBe('Lc 21,28');
    expect(schedule.readings[0].ranges).toEqual([
      { chapter: 3, startVerse: 1, endVerse: 4 },
      { chapter: 3, startVerse: 23, endVerse: 24 },
    ]);
    expect(schedule.readings[1].ranges).toEqual([
      { chapter: 25, startVerse: 4, endVerse: 5 },
      { chapter: 25, startVerse: 8, endVerse: 9 },
      { chapter: 25, startVerse: 10, endVerse: 10 },
      { chapter: 25, startVerse: 14, endVerse: 14 },
    ]);
    expect(schedule.readings[2].ranges).toEqual([{ chapter: 1, startVerse: 57, endVerse: 66 }]);
  });

  it('returns exact readings from yearly USFM tables for December 24, 26, and 27 (2026)', async () => {
    const dec24 = await provider.getDaySchedule('2026-12-24');
    expect(dec24.readings.map((r) => r.bookId)).toEqual(['2SA', 'PSA', 'LUK']);
    expect(dec24.readings[0].referenceLabel).toBe('2Sm 7,1-5.8b-12.14a.16');
    expect(dec24.readings[1].referenceLabel).toBe('Sl 89,2-3.4-5.27 e 29');
    expect(dec24.readings[2].referenceLabel).toBe('Lc 1,67-79');

    const dec26 = await provider.getDaySchedule('2026-12-26');
    expect(dec26.readings.map((r) => r.bookId)).toEqual(['ACT', 'PSA', 'MAT']);

    const dec27 = await provider.getDaySchedule('2026-12-27');
    expect(dec27.readings.map((r) => r.bookId)).toEqual(['SIR', 'PSA', 'COL', 'LUK']);
  });

  it('resolves perpetual cycle-indexed readings beyond 2027 without annual updates', async () => {
    const dec23Future = await provider.getDaySchedule('2030-12-23');
    expect(dec23Future.readings.map((r) => r.referenceLabel)).toEqual([
      'Ml 3,1-4.23-24',
      'Sl 24(25),4-5ab.8-9.10 e 14',
      'Lc 1,57-66',
    ]);

    const dec24Future = await provider.getDaySchedule('2030-12-24');
    expect(dec24Future.readings.map((r) => r.bookId)).toEqual(['2SA', 'PSA', 'LUK']);
    expect(dec24Future.readings[0].referenceLabel).toBe('2Sm 7,1-5.8b-12.14a.16');
    expect(dec24Future.readings[2].referenceLabel).toBe('Lc 1,67-79');
  });

  it('resolves perpetual Sanctoral memorials/feasts (e.g. Sts. Timothy & Titus on 2027-01-26)', async () => {
    const timTitus = await provider.getDaySchedule('2027-01-26');
    expect(timTitus.title).toBe('Santos Timóteo e Tito, Bispos');
    expect(timTitus.color).toBe('white');
    expect(timTitus.readings.map((r) => r.bookId)).toEqual(['2TI', 'PSA', 'LUK']);
    expect(timTitus.readings[0].referenceLabel).toBe('2Tm 1,1-8');
    expect(timTitus.readings[2].referenceLabel).toBe('Lc 10,1-9');

    const peterPaul = await provider.getDaySchedule('2027-06-29');
    expect(peterPaul.title).toBe('São Pedro e São Paulo, Apóstolos');
    expect(peterPaul.color).toBe('red');
    expect(peterPaul.readings).toHaveLength(4);

    // 2031-01-26 is a Sunday — Sunday takes precedence over optional/memorial Sanctoral entries
    const sundayOverride = await provider.getDaySchedule('2031-01-26');
    expect(sundayOverride.readings).toHaveLength(4);
    expect(sundayOverride.color).toBe('green');
  });

  it('propagates AbortError when signal is aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      provider.getDaySchedule('2026-06-16', controller.signal),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});
