/**
 * Imports open-licensed (MIT) citation-only Roman Catholic lectionary metadata
 * from `westhong/catholic-daily-readings` into compact code-split yearly JSON
 * tables under `src/adapters/liturgy/lectionary/dates/{YEAR}.json`.
 *
 * Strictly citation-only (INV-1): zero copyrighted Bible or CNBB/USCCB prose.
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const SOURCE_URL =
  'https://raw.githubusercontent.com/westhong/catholic-daily-readings/main/data/lectionary/readings.json';
const OUTPUT_DIR = path.resolve('src/adapters/liturgy/lectionary/dates');

const BOOK_META = {
  GEN: { abbr: 'Gn' },
  EXO: { abbr: 'Ex' },
  LEV: { abbr: 'Lv' },
  NUM: { abbr: 'Nm' },
  DEU: { abbr: 'Dt' },
  JOS: { abbr: 'Js' },
  JDG: { abbr: 'Jz' },
  RUT: { abbr: 'Rt' },
  '1SA': { abbr: '1Sm' },
  '2SA': { abbr: '2Sm' },
  '1KI': { abbr: '1Rs' },
  '2KI': { abbr: '2Rs' },
  '1CH': { abbr: '1Cr' },
  '2CH': { abbr: '2Cr' },
  EZR: { abbr: 'Esd' },
  NEH: { abbr: 'Ne' },
  TOB: { abbr: 'Tb' },
  JDT: { abbr: 'Jt' },
  EST: { abbr: 'Est' },
  '1MA': { abbr: '1Mc' },
  '2MA': { abbr: '2Mc' },
  JOB: { abbr: 'Jó' },
  PSA: { abbr: 'Sl' },
  PRO: { abbr: 'Pr' },
  ECC: { abbr: 'Ecl' },
  SNG: { abbr: 'Ct' },
  WIS: { abbr: 'Sb' },
  SIR: { abbr: 'Eclo' },
  ISA: { abbr: 'Is' },
  JER: { abbr: 'Jr' },
  LAM: { abbr: 'Lm' },
  BAR: { abbr: 'Br' },
  EZK: { abbr: 'Ez' },
  DAN: { abbr: 'Dn' },
  HOS: { abbr: 'Os' },
  JOL: { abbr: 'Jl' },
  AMO: { abbr: 'Am' },
  OBA: { abbr: 'Ab' },
  JON: { abbr: 'Jn' },
  MIC: { abbr: 'Mq' },
  NAM: { abbr: 'Na' },
  HAB: { abbr: 'Hab' },
  ZEP: { abbr: 'Sf' },
  HAG: { abbr: 'Ag' },
  ZEC: { abbr: 'Zc' },
  MAL: { abbr: 'Ml' },
  MAT: { abbr: 'Mt' },
  MRK: { abbr: 'Mc' },
  LUK: { abbr: 'Lc' },
  JHN: { abbr: 'Jo' },
  ACT: { abbr: 'At' },
  ROM: { abbr: 'Rm' },
  '1CO': { abbr: '1Cor' },
  '2CO': { abbr: '2Cor' },
  GAL: { abbr: 'Gl' },
  EPH: { abbr: 'Ef' },
  PHP: { abbr: 'Fl' },
  COL: { abbr: 'Cl' },
  '1TH': { abbr: '1Ts' },
  '2TH': { abbr: '2Ts' },
  '1TI': { abbr: '1Tm' },
  '2TI': { abbr: '2Tm' },
  TIT: { abbr: 'Tt' },
  PHM: { abbr: 'Fm' },
  HEB: { abbr: 'Hb' },
  JAS: { abbr: 'Tg' },
  '1PE': { abbr: '1Pd' },
  '2PE': { abbr: '2Pd' },
  '1JN': { abbr: '1Jo' },
  '2JN': { abbr: '2Jo' },
  '3JN': { abbr: '3Jo' },
  JUD: { abbr: 'Jd' },
  REV: { abbr: 'Ap' },
};

const ALIAS_TO_USFM = {
  gen: 'GEN', genesis: 'GEN', gn: 'GEN',
  ex: 'EXO', exo: 'EXO', exodus: 'EXO',
  lv: 'LEV', lev: 'LEV', leviticus: 'LEV',
  nm: 'NUM', num: 'NUM', numbers: 'NUM',
  dt: 'DEU', deu: 'DEU', deuteronomy: 'DEU',
  jos: 'JOS', josh: 'JOS', joshua: 'JOS',
  jgs: 'JDG', jdg: 'JDG', judges: 'JDG',
  ru: 'RUT', rut: 'RUT', ruth: 'RUT',
  '1sm': '1SA', '1sa': '1SA', '1samuel': '1SA',
  '2sm': '2SA', '2sa': '2SA', '2samuel': '2SA',
  '1kgs': '1KI', '1ki': '1KI', '1kings': '1KI',
  '2kgs': '2KI', '2ki': '2KI', '2kings': '2KI',
  '1chr': '1CH', '1ch': '1CH', '1chronicles': '1CH',
  '2chr': '2CH', '2ch': '2CH', '2chronicles': '2CH',
  ezr: 'EZR', ezra: 'EZR',
  neh: 'NEH', nehemiah: 'NEH',
  tb: 'TOB', tob: 'TOB', tobit: 'TOB',
  jdt: 'JDT', judith: 'JDT',
  est: 'EST', esther: 'EST',
  '1mc': '1MA', '1ma': '1MA', '1macc': '1MA', '1maccabees': '1MA',
  '2mc': '2MA', '2ma': '2MA', '2macc': '2MA', '2maccabees': '2MA',
  jb: 'JOB', job: 'JOB',
  ps: 'PSA', psa: 'PSA', psalm: 'PSA', psalms: 'PSA',
  prv: 'PRO', pro: 'PRO', prov: 'PRO', proverbs: 'PRO',
  eccl: 'ECC', ecc: 'ECC', ecclesiastes: 'ECC',
  sg: 'SNG', sgs: 'SNG', sng: 'SNG', songofsongs: 'SNG',
  wis: 'WIS', wisdom: 'WIS',
  sir: 'SIR', sirach: 'SIR', sirarch: 'SIR',
  is: 'ISA', isa: 'ISA', isaiah: 'ISA',
  jer: 'JER', jeremiah: 'JER',
  lam: 'LAM', lamentations: 'LAM',
  bar: 'BAR', baruch: 'BAR',
  ez: 'EZK', ezk: 'EZK', ezek: 'EZK', ezekiel: 'EZK',
  dn: 'DAN', dan: 'DAN', daniel: 'DAN',
  hos: 'HOS', hosea: 'HOS',
  jl: 'JOL', jol: 'JOL', joel: 'JOL',
  am: 'AMO', amo: 'AMO', amos: 'AMO',
  ob: 'OBA', oba: 'OBA', obadiah: 'OBA',
  jon: 'JON', jonah: 'JON',
  mi: 'MIC', mic: 'MIC', micah: 'MIC',
  na: 'NAM', nam: 'NAM', nahum: 'NAM',
  hab: 'HAB', habakkuk: 'HAB',
  zep: 'ZEP', zeph: 'ZEP', zephaniah: 'ZEP',
  hg: 'HAG', hag: 'HAG', haggai: 'HAG',
  zec: 'ZEC', zech: 'ZEC', zechariah: 'ZEC',
  mal: 'MAL', malachi: 'MAL',
  mt: 'MAT', mat: 'MAT', matthew: 'MAT',
  mk: 'MRK', mrk: 'MRK', mark: 'MRK',
  lk: 'LUK', luk: 'LUK', luke: 'LUK',
  jn: 'JHN', jhn: 'JHN', john: 'JHN',
  acts: 'ACT', act: 'ACT',
  rom: 'ROM', romans: 'ROM',
  '1cor': '1CO', '1co': '1CO', '1corinthians': '1CO',
  '2cor': '2CO', '2co': '2CO', '2corinthians': '2CO',
  gal: 'GAL', galatians: 'GAL',
  eph: 'EPH', ephesians: 'EPH',
  phil: 'PHP', phiippians: 'PHP', php: 'PHP', philippians: 'PHP',
  col: 'COL', colossians: 'COL',
  '1thes': '1TH', '1th': '1TH', '1thess': '1TH', '1thessalonians': '1TH',
  '2thes': '2TH', '2th': '2TH', '2thess': '2TH', '2thessalonians': '2TH',
  '1tm': '1TI', '1ti': '1TI', '1timothy': '1TI',
  '2tm': '2TI', '2ti': '2TI', '2timothy': '2TI',
  ti: 'TIT', tit: 'TIT', titus: 'TIT',
  phlm: 'PHM', phm: 'PHM', philemon: 'PHM',
  heb: 'HEB', hebrews: 'HEB',
  jas: 'JAS', james: 'JAS',
  '1pt': '1PE', '1pe': '1PE', '1peter': '1PE',
  '2pt': '2PE', '2pe': '2PE', '2peter': '2PE',
  '1jn': '1JN', '1john': '1JN',
  '2jn': '2JN', '2john': '2JN',
  '3jn': '3JN', '3john': '3JN',
  jude: 'JUD', jud: 'JUD',
  rv: 'REV', rev: 'REV', revelation: 'REV',
};

const SLOT_MAP = [
  { key: 'first_reading', slot: 'first-reading', label: '1ª Leitura' },
  { key: 'responsorial_psalm', slot: 'psalm', label: 'Salmo' },
  { key: 'second_reading', slot: 'second-reading', label: '2ª Leitura' },
  { key: 'gospel', slot: 'gospel', label: 'Evangelho' },
];

function normalizeBookKey(raw) {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseVerseRanges(spec, defaultChapter) {
  const ranges = [];
  // Normalize dashes, "and", "or", parentheses, letters (12a -> 12)
  const cleaned = spec
    .replace(/[–—]/g, '-')
    .replace(/\band\b/gi, ',')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s+or\s+.*/i, '')
    .trim();

  // Split cross-chapter ranges separated by ";" or containing "ch:v-ch:v"
  const parts = cleaned.split(/[;,]+/).map((s) => s.trim()).filter(Boolean);
  let currentChapter = defaultChapter;

  for (const part of parts) {
    // Full cross-chapter span like "1:24-2:3" or "11:19-12:6"
    const crossMatch = /^(\d+)\s*:\s*(\d+)[a-z]*\s*-\s*(\d+)\s*:\s*(\d+)[a-z]*$/i.exec(part);
    if (crossMatch) {
      const c1 = Number(crossMatch[1]);
      const v1 = Number(crossMatch[2]);
      const c2 = Number(crossMatch[3]);
      const v2 = Number(crossMatch[4]);
      if (c1 === c2) {
        ranges.push({ chapter: c1, startVerse: v1, endVerse: v2 });
      } else {
        ranges.push({ chapter: c1, startVerse: v1, endVerse: 200 });
        for (let c = c1 + 1; c < c2; c += 1) {
          ranges.push({ chapter: c, startVerse: 1, endVerse: 200 });
        }
        ranges.push({ chapter: c2, startVerse: 1, endVerse: v2 });
      }
      currentChapter = c2;
      continue;
    }

    // Chapter:verse(-endVerse)?
    const cvMatch = /^(\d+)\s*:\s*(\d+)[a-z]*(?:\s*-\s*(\d+)[a-z]*)?$/i.exec(part);
    if (cvMatch) {
      currentChapter = Number(cvMatch[1]);
      const startVerse = Number(cvMatch[2]);
      const endVerse = cvMatch[3] ? Number(cvMatch[3]) : startVerse;
      ranges.push({ chapter: currentChapter, startVerse, endVerse });
      continue;
    }

    // Verse(-endVerse)? in currentChapter
    const vMatch = /^(\d+)[a-z]*(?:\s*-\s*(\d+)[a-z]*)?$/i.exec(part);
    if (vMatch && currentChapter !== null) {
      const startVerse = Number(vMatch[1]);
      const endVerse = vMatch[2] ? Number(vMatch[2]) : startVerse;
      ranges.push({ chapter: currentChapter, startVerse, endVerse });
    }
  }

  return ranges;
}

function formatPtReference(bookId, rawRest) {
  const abbr = BOOK_META[bookId]?.abbr ?? bookId;
  const normalized = rawRest
    .replace(/[–—]/g, '–')
    .replace(/\s*\band\b\s*/gi, ' e ')
    .replace(/:/g, ',')
    .replace(/,\s+/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
  return `${abbr} ${normalized}`;
}

function parseCitation(citation, slot) {
  let raw = String(citation ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^(See|Cf\.?)\s+/i, '');

  if (!raw) return null;

  // Strip trailing alternate option markers ("or ...") only after first full ref
  raw = raw.replace(/;\s*or\s+.*/i, '').trim();

  // Fix missing space between book name and chapter (e.g. "Col1:1-8", "Mt13:47-53", "PS147:12")
  raw = raw.replace(/^([1-3]?\s*[A-Za-z]+?)(\d+:)/, '$1 $2');

  let bookId = null;
  let rest = '';

  const m = /^((?:[1-3]\s+)?[A-Za-z]+(?:\s+of\s+[A-Za-z]+)?)\s+(\d+.*)$/.exec(raw);
  if (m) {
    const key = normalizeBookKey(m[1]);
    bookId = ALIAS_TO_USFM[key] ?? null;
    // Handle typo "M 14:15" -> Malachi/Matthew? Skip ambiguous single-letter.
    rest = m[2].trim();
  } else if (slot === 'psalm' && /^\d+\s*:/.test(raw)) {
    bookId = 'PSA';
    rest = raw;
  }

  if (!bookId) {
    return null;
  }

  const ranges = parseVerseRanges(rest, null);
  if (ranges.length === 0) {
    return null;
  }

  return {
    bookId,
    ranges,
    referenceLabel: formatPtReference(bookId, rest),
  };
}

async function main() {
  const localCachePath = path.join(process.env.TEMP || '/tmp', 'westhong-readings.json');
  let rawText;
  try {
    rawText = await fs.readFile(localCachePath, 'utf8');
  } catch {
    const res = await fetch(SOURCE_URL, { headers: { 'User-Agent': 'biblia-explicada' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${SOURCE_URL}`);
    rawText = await res.text();
  }

  const data = JSON.parse(rawText);
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const byYear = new Map();
  let importedDays = 0;
  let skippedCitations = 0;

  for (const [dateIso, records] of Object.entries(data)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || !Array.isArray(records) || records.length === 0) {
      continue;
    }

    // Prefer default mass record with non-empty readings when multiple masses exist on a day
    const record =
      records.find((r) => r.mass === 'default' && r.readings && Object.keys(r.readings).length > 0) ??
      records.find((r) => r.readings && Object.keys(r.readings).length > 0) ??
      records[0];
    const r = record.readings;
    if (!r) continue;

    const readings = [];
    for (const def of SLOT_MAP) {
      const list = r[def.key];
      if (!Array.isArray(list) || list.length === 0) continue;
      const parsed = parseCitation(list[0].citation, def.slot);
      if (!parsed) {
        skippedCitations += 1;
        continue;
      }
      readings.push({
        slot: def.slot,
        label: def.label,
        bookId: parsed.bookId,
        ranges: parsed.ranges,
        referenceLabel: parsed.referenceLabel,
      });
    }

    // Only keep complete days (at least 1st reading, psalm, gospel)
    const hasFirst = readings.some((item) => item.slot === 'first-reading');
    const hasPsalm = readings.some((item) => item.slot === 'psalm');
    const hasGospel = readings.some((item) => item.slot === 'gospel');
    if (!hasFirst || !hasPsalm || !hasGospel) {
      continue;
    }

    const year = dateIso.slice(0, 4);
    if (!byYear.has(year)) {
      byYear.set(year, {});
    }
    byYear.get(year)[dateIso] = readings;
    importedDays += 1;
  }

  for (const [year, entries] of byYear.entries()) {
    const outPath = path.join(OUTPUT_DIR, `${year}.json`);
    await fs.writeFile(outPath, `${JSON.stringify({ entries })}\n`, 'utf8');
    console.log(`Wrote ${year}.json (${Object.keys(entries).length} days)`);
  }

  console.log(`Total imported days: ${importedDays}, skipped citations: ${skippedCitations}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
