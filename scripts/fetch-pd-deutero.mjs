import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE_BASE_URL =
  'https://raw.githubusercontent.com/revinsoftware/biblia-figueiredo/main/json';
const DEUTERO_BOOKS = ['TOB', 'JDT', 'WIS', 'SIR', 'BAR', '1MA', '2MA'];

const TRANSLATION_ID = 'local-pd:figueiredo';
const TRANSLATION_NAME = 'Bíblia Figueiredo (Toma e Lê)';
const LICENSE = 'CC-BY-4.0';
const ATTRIBUTION = 'Bíblia Figueiredo, edição Toma e Lê (tomaele.com.br)';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = resolve(__dirname, '..', 'public', 'pd-bible', 'pt');

/**
 * Normalizes a book JSON payload from revinsoftware/biblia-figueiredo
 * into the static schema consumed by LocalPdBibleProvider.
 */
function normalizeBookPayload(bookId, raw) {
  const chapters = {};
  const rawChapters = Array.isArray(raw.capitulos) ? raw.capitulos : [];

  for (const chapterEntry of rawChapters) {
    const capNum = Number(chapterEntry.cap);
    if (!Number.isInteger(capNum) || capNum < 1) {
      continue;
    }

    const rawVerses = Array.isArray(chapterEntry.versiculos) ? chapterEntry.versiculos : [];
    const verses = rawVerses
      .map((entry) => ({
        number: Number(entry.v),
        text: typeof entry.texto === 'string' ? entry.texto.trim() : '',
      }))
      .filter((v) => Number.isInteger(v.number) && v.number >= 1 && v.text.length > 0)
      .sort((a, b) => a.number - b.number);

    if (verses.length > 0) {
      chapters[String(capNum)] = verses;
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
    bookName: typeof raw.nome === 'string' && raw.nome.trim() ? raw.nome.trim() : bookId,
    chapters,
  };
}

async function fetchAndSaveBook(bookId) {
  const url = `${SOURCE_BASE_URL}/${bookId}.json`;
  const response = await fetch(url, {
    headers: { 'User-Agent': 'biblia-explicada-fetch-pd-deutero' },
  });

  if (!response.ok) {
    throw new Error(`Failed to download ${bookId} from ${url}: HTTP ${response.status}`);
  }

  const raw = await response.json();
  const normalized = normalizeBookPayload(bookId, raw);
  const outputPath = resolve(OUTPUT_DIR, `${bookId}.json`);
  await writeFile(outputPath, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');

  const chapterCount = Object.keys(normalized.chapters).length;
  const verseCount = Object.values(normalized.chapters).reduce(
    (total, list) => total + list.length,
    0,
  );
  console.log(`Saved ${bookId}.json (${chapterCount} chapters, ${verseCount} verses)`);
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });
  for (const bookId of DEUTERO_BOOKS) {
    await fetchAndSaveBook(bookId);
  }
  console.log(`Done! Normalized ${DEUTERO_BOOKS.length} deuterocanonical books to ${OUTPUT_DIR}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
