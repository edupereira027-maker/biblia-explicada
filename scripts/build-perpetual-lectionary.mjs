/**
 * Converts date-indexed USFM lectionary tables (`src/adapters/liturgy/lectionary/dates/*.json`)
 * into perpetual cycle-indexed tables (`sundays-a/b/c.json`, `weekdays-1/2.json`) keyed by
 * `resolveOrdoDay(dateIso).lectionaryKey`.
 *
 * Works for ANY year forever (no annual maintenance after 2027).
 * Strictly citation-only (INV-1): zero copyrighted Bible or CNBB/USCCB prose.
 */

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const LECTIONARY_DIR = path.resolve('src/adapters/liturgy/lectionary');
const DATES_DIR = path.join(LECTIONARY_DIR, 'dates');

async function loadResolveOrdoDay() {
  const outFile = path.join(os.tmpdir(), 'biblia-ordo-bundle.mjs');
  await esbuild.build({
    entryPoints: [path.resolve('src/domain/liturgy/ordo.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: outFile,
  });
  const mod = await import(`${pathToFileURL(outFile).href}?t=${Date.now()}`);
  return mod.resolveOrdoDay;
}

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, 'utf8'));
}

async function main() {
  const resolveOrdoDay = await loadResolveOrdoDay();

  const targetFiles = {
    sundayA: path.join(LECTIONARY_DIR, 'sundays-a.json'),
    sundayB: path.join(LECTIONARY_DIR, 'sundays-b.json'),
    sundayC: path.join(LECTIONARY_DIR, 'sundays-c.json'),
    weekday1: path.join(LECTIONARY_DIR, 'weekdays-1.json'),
    weekday2: path.join(LECTIONARY_DIR, 'weekdays-2.json'),
  };

  // Load existing tables to preserve curated entries (e.g. 12-23) and fallback arrays
  const existing = {};
  for (const [key, filePath] of Object.entries(targetFiles)) {
    existing[key] = await readJson(filePath);
  }

  const buckets = {
    sundayA: { ...existing.sundayA.entries },
    sundayB: { ...existing.sundayB.entries },
    sundayC: { ...existing.sundayC.entries },
    weekday1: { ...existing.weekday1.entries },
    weekday2: { ...existing.weekday2.entries },
  };

  // Curated keys that must never be overwritten by generic imports
  const curatedWeekdayKeys = new Set([
    '12-23',
    '12-29',
    '12-30',
    '12-31',
    '01-02',
    '01-03',
    '01-04',
    '01-05',
    '01-06',
    '01-07',
    'christmas-w1-1',
    'christmas-w1-2',
    'christmas-w1-3',
    'christmas-w1-4',
    'christmas-w1-5',
    'christmas-w1-6',
  ]);

  const yearFiles = (await fs.readdir(DATES_DIR)).filter((f) => f.endsWith('.json')).sort();
  let totalMapped = 0;

  for (const file of yearFiles) {
    const { entries } = await readJson(path.join(DATES_DIR, file));
    for (const [dateIso, readings] of Object.entries(entries)) {
      const ordo = resolveOrdoDay(dateIso);

      // Fixed Brazilian solemnities live in solemnities-br.json
      if (ordo.solemnityKey) {
        continue;
      }

      if (ordo.hasSecondReading) {
        // Sunday reading — requires 4 readings (first, psalm, second, gospel)
        if (!readings.some((r) => r.slot === 'second-reading')) {
          continue;
        }
        const target =
          ordo.sundayCycle === 'A'
            ? buckets.sundayA
            : ordo.sundayCycle === 'B'
              ? buckets.sundayB
              : buckets.sundayC;
        if (!target[ordo.lectionaryKey]) {
          target[ordo.lectionaryKey] = readings;
          totalMapped += 1;
        }
      } else {
        // Weekday reading — 3 readings (skip sanctoral overrides with 2nd reading)
        if (readings.some((r) => r.slot === 'second-reading')) {
          continue;
        }
        // Late Advent O-Antiphon ferias (12-17..12-24) are fixed by date across BOTH weekday cycles I and II
        const isFixedLateAdvent = /^12-(1[7-9]|2[0-4])$/.test(ordo.lectionaryKey);
        if (isFixedLateAdvent) {
          for (const bk of [buckets.weekday1, buckets.weekday2]) {
            if (!curatedWeekdayKeys.has(ordo.lectionaryKey) && !bk[ordo.lectionaryKey]) {
              bk[ordo.lectionaryKey] = readings;
              totalMapped += 1;
            }
          }
          continue;
        }

        const target = ordo.weekdayCycle === 'I' ? buckets.weekday1 : buckets.weekday2;
        if (!curatedWeekdayKeys.has(ordo.lectionaryKey) && !target[ordo.lectionaryKey]) {
          target[ordo.lectionaryKey] = readings;
          totalMapped += 1;
        }
      }
    }
  }

  for (const [key, filePath] of Object.entries(targetFiles)) {
    const sortedEntries = {};
    for (const k of Object.keys(buckets[key]).sort()) {
      sortedEntries[k] = buckets[key][k];
    }
    const output = {
      entries: sortedEntries,
      fallback: existing[key].fallback,
    };
    await fs.writeFile(filePath, `${JSON.stringify(output)}\n`, 'utf8');
    console.log(`Wrote ${path.basename(filePath)}: ${Object.keys(sortedEntries).length} perpetual entries`);
  }

  console.log(`Total mapped entries: ${totalMapped}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
