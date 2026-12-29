import { describe, expect, it } from 'vitest';
import { getBookById } from '../../../domain/bible/books';
import { resolveOrdoDay } from '../../../domain/liturgy/ordo';
import type { LiturgicalReadingRef } from '../../../domain/liturgy/types';
import solemnitiesTable from '../lectionary/solemnities-br.json';
import sundaysATable from '../lectionary/sundays-a.json';
import sundaysBTable from '../lectionary/sundays-b.json';
import sundaysCTable from '../lectionary/sundays-c.json';
import weekdays1Table from '../lectionary/weekdays-1.json';
import weekdays2Table from '../lectionary/weekdays-2.json';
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

  it('resolves exact Roman Lectionary / Canção Nova readings for Christmas Octave (Dec 29-31), pre/post-Epiphany, and Mary Mother of the Church', async () => {
    const dec29 = await provider.getDaySchedule('2026-12-29');
    expect(dec29.title).toBe('5º Dia na Oitava do Natal');
    expect(dec29.readings.map((r) => r.referenceLabel)).toEqual([
      '1Jo 2,3-11',
      'Sl 95(96),1-2a.2b-3.5b-6',
      'Lc 2,22-35',
    ]);

    const dec30 = await provider.getDaySchedule('2026-12-30');
    expect(dec30.title).toBe('6º Dia na Oitava do Natal');
    expect(dec30.readings.map((r) => r.referenceLabel)).toEqual([
      '1Jo 2,12-17',
      'Sl 95(96),7-8a.8b-9.10',
      'Lc 2,36-40',
    ]);

    const dec31 = await provider.getDaySchedule('2026-12-31');
    expect(dec31.title).toBe('7º Dia na Oitava do Natal');
    expect(dec31.readings.map((r) => r.referenceLabel)).toEqual([
      '1Jo 2,18-21',
      'Sl 95(96),1-2.11-12.13',
      'Jo 1,1-18',
    ]);

    const jan3PreEpiphany = await provider.getDaySchedule('2029-01-03');
    expect(jan3PreEpiphany.readings.map((r) => r.referenceLabel)).toEqual([
      '1Jo 2,29–3,6',
      'Sl 97(98),1.3cd-4.5-6',
      'Jo 1,29-34',
    ]);

    const postEpiphanyTue = await provider.getDaySchedule('2026-01-06');
    expect(postEpiphanyTue.title).toBe('Terça-feira depois da Epifania');
    expect(postEpiphanyTue.readings.map((r) => r.referenceLabel)).toEqual([
      '1Jo 4,7-10',
      'Sl 71(72),1-2.3-4ab.7-8',
      'Mc 6,34-44',
    ]);

    const maryMother = await provider.getDaySchedule('2026-05-25');
    expect(maryMother.title).toBe('Bem-aventurada Virgem Maria, Mãe da Igreja');
    expect(maryMother.readings.map((r) => r.referenceLabel)).toEqual([
      'Gn 3,9-15.20',
      'Sl 86(87),1-2.3 e 5.6-7',
      'Jo 19,25-34',
    ]);
  });

  it('has 100% direct lectionary coverage across 12 full calendar years (2025-2036, zero fallback hits) and Cycle I/II gospel consistency', () => {
    const solEntries = solemnitiesTable.entries as unknown as Record<
      string,
      readonly LiturgicalReadingRef[]
    >;
    const sunAEntries = sundaysATable.entries as unknown as Record<
      string,
      readonly LiturgicalReadingRef[]
    >;
    const sunBEntries = sundaysBTable.entries as unknown as Record<
      string,
      readonly LiturgicalReadingRef[]
    >;
    const sunCEntries = sundaysCTable.entries as unknown as Record<
      string,
      readonly LiturgicalReadingRef[]
    >;
    const w1Entries = weekdays1Table.entries as unknown as Record<
      string,
      readonly LiturgicalReadingRef[]
    >;
    const w2Entries = weekdays2Table.entries as unknown as Record<
      string,
      readonly LiturgicalReadingRef[]
    >;

    const missingDates: string[] = [];
    for (let year = 2025; year <= 2036; year += 1) {
      const startMs = Date.UTC(year, 0, 1);
      const endMs = Date.UTC(year, 11, 31);
      for (let ms = startMs; ms <= endMs; ms += 86_400_000) {
        const dateIso = new Date(ms).toISOString().slice(0, 10);
        const ordo = resolveOrdoDay(dateIso);
        let directHit = ordo.solemnityKey ? solEntries[ordo.solemnityKey] : undefined;
        if (!directHit) {
          if (ordo.hasSecondReading) {
            const sunTable =
              ordo.sundayCycle === 'A'
                ? sunAEntries
                : ordo.sundayCycle === 'B'
                  ? sunBEntries
                  : sunCEntries;
            directHit = sunTable[ordo.lectionaryKey];
          } else {
            const wkTable = ordo.weekdayCycle === 'I' ? w1Entries : w2Entries;
            directHit = wkTable[ordo.lectionaryKey];
          }
        }
        if (!directHit || directHit.length < 3) {
          missingDates.push(`${dateIso} (${ordo.lectionaryKey})`);
          continue;
        }

        // Validate canonical USFM chapter bounds (except known deuterocanonical Daniel 13 on lent-w5-1)
        for (const reading of directHit) {
          const book = getBookById(reading.bookId);
          expect(book).toBeDefined();
          if (ordo.lectionaryKey !== 'lent-w5-1') {
            for (const rng of reading.ranges) {
              expect(rng.chapter).toBeGreaterThanOrEqual(1);
              expect(rng.chapter).toBeLessThanOrEqual(book!.chapters);
              expect(rng.startVerse).toBeGreaterThanOrEqual(1);
              expect(rng.endVerse).toBeGreaterThanOrEqual(rng.startVerse);
            }
          }
        }
      }
    }

    expect(missingDates).toEqual([]);

    // Verify Cycle I and Cycle II weekday invariants:
    // 1. Seasonal weekday entries (Advent, Christmas, Lent, Easter) must match identically
    // 2. Ordinary Time weekday Gospels must match identically between Cycle I and Cycle II
    const normRef = (ref?: LiturgicalReadingRef) =>
      ref
        ? `${ref.bookId}:${ref.ranges.map((rng) => `${rng.chapter}.${rng.startVerse}-${rng.endVerse}`).join(',')}`
        : 'NONE';

    const allWeekdayKeys = new Set([...Object.keys(w1Entries), ...Object.keys(w2Entries)]);
    for (const key of allWeekdayKeys) {
      const c1 = w1Entries[key];
      const c2 = w2Entries[key];
      expect(c1, `Missing ${key} in weekdays-1.json`).toBeDefined();
      expect(c2, `Missing ${key} in weekdays-2.json`).toBeDefined();

      if (!key.startsWith('ordinary-')) {
        expect(c1.map(normRef), `Seasonal mismatch on ${key}`).toEqual(c2.map(normRef));
      } else {
        const g1 = normRef(c1.find((item) => item.slot === 'gospel'));
        const g2 = normRef(c2.find((item) => item.slot === 'gospel'));
        expect(g1, `Ordinary Time gospel mismatch on ${key}`).toBe(g2);
      }
    }
  });
});
