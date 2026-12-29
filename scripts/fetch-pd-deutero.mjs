import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SOURCE_URL =
  'https://raw.githubusercontent.com/bibliacatolica/biblia/main/biblia-matos-soares-completa.json';

export const DEUTERO_BOOKS = [
  { id: 'TOB', name: 'Tobias', chapters: 14 },
  { id: 'JDT', name: 'Judite', chapters: 16 },
  { id: 'WIS', name: 'Sabedoria', chapters: 19 },
  { id: 'SIR', name: 'Eclesiástico', chapters: 51 },
  { id: 'BAR', name: 'Baruc', chapters: 6 },
  { id: '1MA', name: '1 Macabeus', chapters: 16 },
  { id: '2MA', name: '2 Macabeus', chapters: 15 },
];

export const DEUTERO_BOOK_MAP = new Map(DEUTERO_BOOKS.map((book) => [book.id, book]));

export const TRANSLATION_ID = 'local-pd:matos-soares';
export const TRANSLATION_NAME = 'Bíblia Pe. Matos Soares (1956)';
export const LICENSE = 'CC0-1.0';
export const ATTRIBUTION =
  'Bíblia Sagrada — Tradução Pe. Matos Soares (Domínio público / CC0, via bibliacatolica/biblia, ortografia AO90)';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, '..');
const OUTPUT_DIR = resolve(PROJECT_ROOT, 'public', 'pd-bible', 'pt');
const LECTIONARY_DIR = resolve(PROJECT_ROOT, 'src', 'adapters', 'liturgy', 'lectionary');

const EXPECTED_DEUTERO_LECTIONARY_READINGS = 65;
const SENTINEL_CHAPTER_END_VERSE = 90;

function applyCasePattern(original, replacement) {
  if (original === original.toUpperCase()) {
    return replacement.toUpperCase();
  }
  const firstChar = original[0] ?? '';
  if (firstChar === firstChar.toUpperCase() && firstChar !== firstChar.toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

const WORD_REPLACEMENTS = [
  // Consoantes mudas verificadas (preservando pronunciadas: facto, egípcio, pacto, aspecto, etc.)
  ['egipto', 'egito'],
  ['acção', 'ação'],
  ['acções', 'ações'],
  ['inacção', 'inação'],
  ['protecção', 'proteção'],
  ['correcção', 'correção'],
  ['correcções', 'correções'],
  ['detracção', 'detração'],
  ['direcção', 'direção'],
  ['colecção', 'coleção'],
  ['recto', 'reto'],
  ['recta', 'reta'],
  ['rectos', 'retos'],
  ['rectas', 'retas'],
  ['rectidão', 'retidão'],
  ['rectaguarda', 'retaguarda'],
  ['directo', 'direto'],
  ['directa', 'direta'],
  ['directos', 'diretos'],
  ['directas', 'diretas'],
  ['directamente', 'diretamente'],
  ['director', 'diretor'],
  ['directores', 'diretores'],
  ['objecto', 'objeto'],
  ['objectos', 'objetos'],
  ['projecto', 'projeto'],
  ['projectos', 'projetos'],
  ['protector', 'protetor'],
  ['protectores', 'protetores'],
  ['protectora', 'protetora'],
  ['protectoras', 'protetoras'],
  ['efectivo', 'efetivo'],
  ['efectiva', 'efetiva'],
  ['efectivos', 'efetivos'],
  ['efectivas', 'efetivas'],
  ['efectivamente', 'efetivamente'],
  ['arquitecto', 'arquiteto'],
  ['arquitectos', 'arquitetos'],
  ['acto', 'ato'],
  ['actos', 'atos'],
  ['tecto', 'teto'],
  ['tectos', 'tetos'],
  ['exacto', 'exato'],
  ['exacta', 'exata'],
  ['exactos', 'exatos'],
  ['exactas', 'exatas'],
  ['exactamente', 'exatamente'],
  ['colecta', 'coleta'],
  ['colectas', 'coletas'],
  ['afecto', 'afeto'],
  ['afectos', 'afetos'],
  ['activo', 'ativo'],
  ['activa', 'ativa'],
  ['activos', 'ativos'],
  ['activas', 'ativas'],
  ['actividade', 'atividade'],
  ['actividades', 'atividades'],
  ['atractivo', 'atrativo'],
  ['atractiva', 'atrativa'],
  ['atractivos', 'atrativos'],
  ['atractivas', 'atrativas'],
  ['espectáculo', 'espetáculo'],
  ['espectáculos', 'espetáculos'],
  ['inspector', 'inspetor'],
  ['inspectores', 'inspetores'],
  ['insecto', 'inseto'],
  ['insectos', 'insetos'],
  ['reflectir', 'refletir'],
  ['reflectindo', 'refletindo'],
  ['reflectem', 'refletem'],
  ['reflectido', 'refletido'],
  ['reflectida', 'refletida'],
  ['irreflectido', 'irrefletido'],
  ['irreflectida', 'irrefletida'],
  ['excepto', 'exceto'],
  ['excepção', 'exceção'],
  ['excepções', 'exceções'],
  ['ceptro', 'cetro'],
  ['ceptros', 'cetros'],
  ['óptimo', 'ótimo'],
  ['óptima', 'ótima'],
  ['óptimos', 'ótimos'],
  ['óptimas', 'ótimas'],
  ['adoptar', 'adotar'],
  ['carácter', 'caráter'],
  // Ditongos abertos paroxítonos pré-AO90
  ['assembléia', 'assembleia'],
  ['assembléias', 'assembleias'],
  ['heróico', 'heroico'],
  ['heróica', 'heroica'],
  ['heróicos', 'heroicos'],
  ['heróicas', 'heroicas'],
  ['idéia', 'ideia'],
  ['idéias', 'ideias'],
];

const WORD_REPLACEMENT_MAP = new Map(WORD_REPLACEMENTS);
const WORD_REPLACEMENT_REGEX = new RegExp(
  `(?<![\\p{L}\\p{N}_])(${WORD_REPLACEMENTS.map(([from]) => from).join('|')})(?![\\p{L}\\p{N}_])`,
  'giu',
);

/**
 * Deterministic Portuguese orthography normalization to AO90 for Pe. Matos Soares text.
 * - Eliminates trema (ü -> u, Ü -> U)
 * - Eliminates differential grave accent (ò -> o, Ò -> O: sòmente -> somente, sòzinho -> sozinho)
 * - Eliminates circumflex in -êem hiatus (crêem/dêem/vêem -> creem/deem/veem)
 * - Normalizes verified silent consonants and pre-AO90 paroxytone diphthongs while preserving
 *   pronounced consonants (facto, egípcio, pacto, aspecto, etc.).
 */
export function normalizeOrthographyAo90(text) {
  if (typeof text !== 'string') {
    throw new TypeError('normalizeOrthographyAo90 expects a string');
  }

  return text
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .replace(/(?<=\p{L})à/gu, 'a')
    .replace(/(?<=\p{L})À/gu, 'A')
    .replace(/è/g, 'e')
    .replace(/È/g, 'E')
    .replace(/ì/g, 'i')
    .replace(/Ì/g, 'I')
    .replace(/ò/g, 'o')
    .replace(/Ò/g, 'O')
    .replace(/ù/g, 'u')
    .replace(/Ù/g, 'U')
    .replace(/(?<![\p{L}\p{N}_])([\p{L}]*)êem(?![\p{L}\p{N}_])/gu, '$1eem')
    .replace(/(?<![\p{L}\p{N}_])([\p{L}]*)ÊEM(?![\p{L}\p{N}_])/gu, '$1EEM')
    .replace(WORD_REPLACEMENT_REGEX, (match) => {
      const target = WORD_REPLACEMENT_MAP.get(match.toLowerCase());
      return target ? applyCasePattern(match, target) : match;
    });
}

/**
 * Normalizes and strictly validates a single book from bibliacatolica/biblia
 * (`biblia-matos-soares-completa.json`) into the static v1 schema consumed by LocalPdBibleProvider.
 */
export function normalizeBookPayload(bookId, rawBook) {
  const canonicalBook = DEUTERO_BOOK_MAP.get(bookId);
  if (!canonicalBook) {
    throw new Error(`Unsupported deuterocanonical bookId: "${bookId}".`);
  }

  if (!rawBook || typeof rawBook !== 'object' || Array.isArray(rawBook)) {
    throw new Error(`Invalid raw book payload for ${bookId}.`);
  }

  if (rawBook.id && rawBook.id !== bookId) {
    throw new Error(`Book ID mismatch: expected "${bookId}", received "${rawBook.id}".`);
  }

  const rawChapters = rawBook.chapters;
  if (!rawChapters || typeof rawChapters !== 'object' || Array.isArray(rawChapters)) {
    throw new Error(`Missing or invalid chapters map in ${bookId}.`);
  }

  const chapterEntries = Object.entries(rawChapters);
  if (chapterEntries.length === 0) {
    throw new Error(`Book ${bookId} contains no chapters.`);
  }

  const chapters = {};
  const parsedChapterNumbers = [];

  for (const [chapterKey, rawVerses] of chapterEntries) {
    if (!/^[1-9]\d*$/.test(chapterKey)) {
      throw new Error(`Invalid chapter key "${chapterKey}" in ${bookId}.`);
    }
    const chapterNum = Number(chapterKey);
    parsedChapterNumbers.push(chapterNum);

    if (!Array.isArray(rawVerses) || rawVerses.length === 0) {
      throw new Error(`Chapter ${bookId} ${chapterNum} has no verses.`);
    }

    const seenVerses = new Set();
    const normalizedVerses = [];

    for (let idx = 0; idx < rawVerses.length; idx += 1) {
      const entry = rawVerses[idx];
      if (!entry || typeof entry !== 'object') {
        throw new Error(`Invalid verse entry at index ${idx} in ${bookId} ${chapterNum}.`);
      }

      const verseNumber = entry.v;
      if (typeof verseNumber !== 'number' || !Number.isInteger(verseNumber) || verseNumber < 1) {
        throw new Error(
          `Invalid verse number "${String(verseNumber)}" in ${bookId} ${chapterNum}.`,
        );
      }

      if (seenVerses.has(verseNumber)) {
        throw new Error(`Duplicate verse number ${verseNumber} in ${bookId} ${chapterNum}.`);
      }
      seenVerses.add(verseNumber);

      if (typeof entry.t !== 'string') {
        throw new Error(`Missing verse text for ${bookId} ${chapterNum}:${verseNumber}.`);
      }

      const cleanedText = normalizeOrthographyAo90(entry.t.replace(/\s+/g, ' ').trim());
      if (cleanedText.length === 0) {
        throw new Error(`Empty verse text for ${bookId} ${chapterNum}:${verseNumber}.`);
      }

      normalizedVerses.push({
        number: verseNumber,
        text: cleanedText,
      });
    }

    normalizedVerses.sort((a, b) => a.number - b.number);
    chapters[String(chapterNum)] = normalizedVerses;
  }

  parsedChapterNumbers.sort((a, b) => a - b);
  if (parsedChapterNumbers.length !== canonicalBook.chapters) {
    throw new Error(
      `Chapter count mismatch for ${bookId}: expected ${canonicalBook.chapters}, got ${parsedChapterNumbers.length}.`,
    );
  }
  for (let expected = 1; expected <= canonicalBook.chapters; expected += 1) {
    if (!chapters[String(expected)]) {
      throw new Error(`Missing canonical chapter ${expected} in ${bookId}.`);
    }
  }

  return {
    version: 1,
    translationId: TRANSLATION_ID,
    translationName: TRANSLATION_NAME,
    language: 'pt',
    license: LICENSE,
    attribution: ATTRIBUTION,
    bookId,
    bookName: canonicalBook.name,
    chapters,
  };
}

/**
 * Extracts and validates all 7 deuterocanonical books from the full bibliacatolica JSON payload.
 */
export function extractDeuterocanonicalBooks(fullBiblePayload) {
  if (
    !fullBiblePayload ||
    typeof fullBiblePayload !== 'object' ||
    !Array.isArray(fullBiblePayload.books)
  ) {
    throw new Error('Invalid bibliacatolica payload: expected an object with a "books" array.');
  }

  const rawById = new Map();
  for (const rawBook of fullBiblePayload.books) {
    if (rawBook && typeof rawBook === 'object' && typeof rawBook.id === 'string') {
      rawById.set(rawBook.id, rawBook);
    }
  }

  const normalizedById = new Map();
  for (const canonicalBook of DEUTERO_BOOKS) {
    const rawBook = rawById.get(canonicalBook.id);
    if (!rawBook) {
      throw new Error(`Deuterocanonical book "${canonicalBook.id}" not found in source payload.`);
    }
    normalizedById.set(canonicalBook.id, normalizeBookPayload(canonicalBook.id, rawBook));
  }

  return normalizedById;
}

/**
 * Validates that every deuterocanonical reading in the Brazilian lectionary JSON files
 * resolves without gaps against the normalized book assets.
 */
export async function validateLectionaryCoverage(
  normalizedBooksById,
  lectionaryDir = LECTIONARY_DIR,
) {
  const files = (await readdir(lectionaryDir)).filter((file) => file.endsWith('.json')).sort();
  if (files.length === 0) {
    throw new Error(`No lectionary JSON files found in ${lectionaryDir}.`);
  }

  let readingsChecked = 0;
  const failures = [];

  const visit = (node, file) => {
    if (Array.isArray(node)) {
      for (const item of node) {
        visit(item, file);
      }
      return;
    }
    if (!node || typeof node !== 'object') {
      return;
    }

    if (
      typeof node.bookId === 'string' &&
      DEUTERO_BOOK_MAP.has(node.bookId) &&
      Array.isArray(node.ranges)
    ) {
      readingsChecked += 1;
      const asset = normalizedBooksById.get(node.bookId);
      if (!asset) {
        failures.push(`${file} (${node.referenceLabel}): missing book asset ${node.bookId}`);
        return;
      }

      for (const range of node.ranges) {
        const chapterVerses = asset.chapters[String(range.chapter)];
        if (!Array.isArray(chapterVerses) || chapterVerses.length === 0) {
          failures.push(
            `${file} (${node.referenceLabel}): missing chapter ${node.bookId} ${range.chapter}`,
          );
          continue;
        }

        const start = Math.min(range.startVerse, range.endVerse);
        const end = Math.max(range.startVerse, range.endVerse);
        const maxChapterVerse = chapterVerses[chapterVerses.length - 1].number;
        const effectiveEnd = end >= SENTINEL_CHAPTER_END_VERSE ? maxChapterVerse : end;

        if (start > maxChapterVerse) {
          failures.push(
            `${file} (${node.referenceLabel}): start verse ${start} exceeds max verse ${maxChapterVerse} in ${node.bookId} ${range.chapter}`,
          );
          continue;
        }

        const matching = chapterVerses.filter((v) => v.number >= start && v.number <= effectiveEnd);
        if (matching.length === 0) {
          failures.push(
            `${file} (${node.referenceLabel}): empty slice for ${node.bookId} ${range.chapter}:${start}-${effectiveEnd}`,
          );
          continue;
        }

        const present = new Set(chapterVerses.map((v) => v.number));
        for (let v = start; v <= effectiveEnd; v += 1) {
          if (!present.has(v)) {
            failures.push(
              `${file} (${node.referenceLabel}): missing verse ${node.bookId} ${range.chapter}:${v}`,
            );
          }
        }
      }
    }

    for (const value of Object.values(node)) {
      visit(value, file);
    }
  };

  for (const file of files) {
    const content = await readFile(resolve(lectionaryDir, file), 'utf8');
    visit(JSON.parse(content), file);
  }

  if (readingsChecked < EXPECTED_DEUTERO_LECTIONARY_READINGS) {
    failures.push(
      `Expected at least ${EXPECTED_DEUTERO_LECTIONARY_READINGS} deuterocanonical lectionary readings, found ${readingsChecked}.`,
    );
  }

  if (failures.length > 0) {
    throw new Error(`Lectionary validation failed (${failures.length} issues):\n${failures.join('\n')}`);
  }

  return { readingsChecked };
}

async function fetchSourcePayload(inputPath) {
  if (inputPath) {
    const raw = await readFile(resolve(inputPath), 'utf8');
    return JSON.parse(raw);
  }

  const response = await fetch(SOURCE_URL, {
    headers: { 'User-Agent': 'biblia-explicada-fetch-pd-deutero' },
  });

  if (!response.ok) {
    throw new Error(`Failed to download ${SOURCE_URL}: HTTP ${response.status}`);
  }

  return response.json();
}

function parseInputArg(argv) {
  const idx = argv.indexOf('--input');
  if (idx !== -1 && argv[idx + 1]) {
    return argv[idx + 1];
  }
  return undefined;
}

async function main() {
  const inputPath = parseInputArg(process.argv.slice(2));
  const fullPayload = await fetchSourcePayload(inputPath);
  const normalizedBooks = extractDeuterocanonicalBooks(fullPayload);
  const { readingsChecked } = await validateLectionaryCoverage(normalizedBooks);

  await mkdir(OUTPUT_DIR, { recursive: true });

  for (const canonicalBook of DEUTERO_BOOKS) {
    const asset = normalizedBooks.get(canonicalBook.id);
    const outputPath = resolve(OUTPUT_DIR, `${canonicalBook.id}.json`);
    await writeFile(outputPath, `${JSON.stringify(asset, null, 2)}\n`, 'utf8');

    const chapterCount = Object.keys(asset.chapters).length;
    const verseCount = Object.values(asset.chapters).reduce((total, list) => total + list.length, 0);
    console.log(`Saved ${canonicalBook.id}.json (${chapterCount} chapters, ${verseCount} verses)`);
  }

  console.log(
    `Done! Normalized ${DEUTERO_BOOKS.length} deuterocanonical books to ${OUTPUT_DIR} and validated ${readingsChecked} lectionary readings with 0 failures.`,
  );
}

const isMainModule =
  Boolean(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
