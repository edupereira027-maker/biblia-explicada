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

  it('propagates AbortError when signal is aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      provider.getDaySchedule('2026-06-16', controller.signal),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});
