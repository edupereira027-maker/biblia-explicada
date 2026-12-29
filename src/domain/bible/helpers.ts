import { AppError } from '../shared/app-error.js';
import { CANONICAL_BIBLE_BOOKS } from './books.js';
import type {
  BibleBook,
  BibleSource,
  LicenseEvaluation,
  Passage,
  TranslationId,
  TranslationScope,
  UsfmBookId,
} from './types.js';

const PROTO_BOOK_IDS: readonly UsfmBookId[] = CANONICAL_BIBLE_BOOKS.filter(
  (book) => book.canon === 'proto',
).map((book) => book.id);
const DEUTERO_BOOK_IDS: readonly UsfmBookId[] = CANONICAL_BIBLE_BOOKS.filter(
  (book) => book.canon === 'deutero',
).map((book) => book.id);
const NT_BOOK_IDS: readonly UsfmBookId[] = CANONICAL_BIBLE_BOOKS.filter(
  (book) => book.testament === 'NT',
).map((book) => book.id);
const NT_BOOK_ID_SET: ReadonlySet<UsfmBookId> = new Set(NT_BOOK_IDS);

export function deriveTranslationScope(books: readonly BibleBook[]): TranslationScope {
  if (books.length === 0) {
    return 'partial';
  }
  const present = new Set<UsfmBookId>(books.map((book) => book.id));
  const hasAllProto = PROTO_BOOK_IDS.every((id) => present.has(id));
  if (hasAllProto) {
    const hasAnyDeutero = DEUTERO_BOOK_IDS.some((id) => present.has(id));
    return hasAnyDeutero ? 'with-deutero' : 'full';
  }

  const hasAllNt = NT_BOOK_IDS.every((id) => present.has(id));
  if (present.size === NT_BOOK_ID_SET.size && hasAllNt) {
    return 'nt-only';
  }

  return 'partial';
}

export const API_BIBLE_NTLH_RAW_ID = 'acef2bc597c450a1-01' as const;
export const API_BIBLE_NTLH_TRANSLATION_ID: TranslationId = `api-bible:${API_BIBLE_NTLH_RAW_ID}`;
export const API_BIBLE_LICENSE_LABEL = 'Licenciada via API.Bible' as const;

const TRANSLATION_ID_PATTERN = /^(bible-api|helloao|local-pd|api-bible):([a-zA-Z0-9_-]+)$/;

const RESTRICTIVE_LICENSE_PATTERNS: readonly RegExp[] = [
  /all\s+rights\s+reserved/i,
  /todos\s+os\s+direitos\s+reservados/i,
  /direitos\s+reservados/i,
  /\brestrict(?:ed|ive)\b/i,
  /\bproprietary\b/i,
  /permission\s+required/i,
  /not[-\s]?allowed/i,
  /\bnc\b/i,
  /non[-\s]?commercial/i,
  /n[ãa]o\s+comercial/i,
  /\bnd\b/i,
  /no[-\s]?deriv(?:atives|s)?/i,
  /sem\s+deriva[çc][õo]es/i,
];

const COPYRIGHT_HEADER_PATTERN = /\bcopyright(?:ed)?\b/i;

const RESTRICTIVE_URL_PATTERNS: readonly RegExp[] = [
  /creativecommons\.org\/licenses\/by-nc/i,
  /creativecommons\.org\/licenses\/by-nd/i,
  /\/licenses\/[^/]*(?:nc|nd)/i,
];

const CC_BY_SA_PATTERN =
  /^cc[\s-]+by[\s-]+sa(?:[\s-]+(\d+(?:\.\d+)?)(?:[\s-]+([a-z]{2}))?)?(?:[\s-]+(?:international|unported))?$/i;
const CC_BY_PATTERN =
  /^cc[\s-]+by(?:[\s-]+(\d+(?:\.\d+)?)(?:[\s-]+([a-z]{2}))?)?(?:[\s-]+(?:international|unported))?$/i;
const CC0_PATTERN = /^cc[\s-]?0(?:[\s-]+(\d+(?:\.\d+)?))?(?:[\s-]+universal)?$/i;
const PUBLIC_DOMAIN_PATTERN = /^(?:public\s+domain|dom[íi]nio\s+p[úu]blico|pd)$/i;

export function sanitizeLicenseUrl(url?: string | null): string | undefined {
  if (typeof url !== 'string') {
    return undefined;
  }
  const trimmed = url.trim();
  if (!trimmed) {
    return undefined;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    return trimmed;
  } catch {
    return undefined;
  }
}

export function evaluateTranslationLicense(
  license?: string | null,
  licenseUrl?: string | null,
): LicenseEvaluation {
  const raw = typeof license === 'string' ? license.trim() : '';
  if (!raw) {
    return {
      eligible: false,
      requiresAttribution: false,
      reason: 'missing',
    };
  }

  const head = raw.split(';')[0] ?? '';
  if (
    RESTRICTIVE_LICENSE_PATTERNS.some((pattern) => pattern.test(raw)) ||
    COPYRIGHT_HEADER_PATTERN.test(head)
  ) {
    return {
      eligible: false,
      requiresAttribution: false,
      reason: 'restrictive',
    };
  }

  const safeUrl = sanitizeLicenseUrl(licenseUrl);
  if (safeUrl && RESTRICTIVE_URL_PATTERNS.some((pattern) => pattern.test(safeUrl))) {
    return {
      eligible: false,
      requiresAttribution: false,
      reason: 'restrictive',
    };
  }

  const candidate = head
    .replace(/\s*\((?:[^()]|\([^()]*\))*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (PUBLIC_DOMAIN_PATTERN.test(candidate)) {
    return {
      eligible: true,
      kind: 'public-domain',
      label: 'Domínio público',
      requiresAttribution: false,
    };
  }

  const cc0Match = CC0_PATTERN.exec(candidate);
  if (cc0Match) {
    const version = cc0Match[1];
    return {
      eligible: true,
      kind: 'cc0',
      label: version ? `CC0 ${version}` : 'CC0',
      requiresAttribution: false,
    };
  }

  const ccBySaMatch = CC_BY_SA_PATTERN.exec(candidate);
  if (ccBySaMatch) {
    const version = ccBySaMatch[1];
    const jurisdiction = ccBySaMatch[2];
    const parts = ['CC BY-SA'];
    if (version) parts.push(version);
    if (jurisdiction) parts.push(jurisdiction.toUpperCase());
    return {
      eligible: true,
      kind: 'cc-by-sa',
      label: parts.join(' '),
      requiresAttribution: true,
    };
  }

  const ccByMatch = CC_BY_PATTERN.exec(candidate);
  if (ccByMatch) {
    const version = ccByMatch[1];
    const jurisdiction = ccByMatch[2];
    const parts = ['CC BY'];
    if (version) parts.push(version);
    if (jurisdiction) parts.push(jurisdiction.toUpperCase());
    return {
      eligible: true,
      kind: 'cc-by',
      label: parts.join(' '),
      requiresAttribution: true,
    };
  }

  return {
    eligible: false,
    requiresAttribution: false,
    reason: 'unrecognized',
  };
}

export function evaluateApiBibleLicense(copyright?: string | null): LicenseEvaluation {
  const raw = typeof copyright === 'string' ? copyright.trim() : '';
  if (!raw) {
    return {
      eligible: false,
      requiresAttribution: false,
      reason: 'missing',
    };
  }

  return {
    eligible: true,
    kind: 'api-licensed',
    label: API_BIBLE_LICENSE_LABEL,
    requiresAttribution: true,
  };
}

export function evaluateTranslationLicenseForSource(
  source: BibleSource,
  license?: string | null,
  licenseUrl?: string | null,
  attribution?: string | null,
): LicenseEvaluation {
  if (source === 'api-bible') {
    return evaluateApiBibleLicense(attribution);
  }
  return evaluateTranslationLicense(license, licenseUrl);
}

export function isValidTranslationId(value: unknown): value is TranslationId {
  return typeof value === 'string' && TRANSLATION_ID_PATTERN.test(value);
}

export function parseTranslationId(id: TranslationId): { source: BibleSource; rawId: string } {
  const match = TRANSLATION_ID_PATTERN.exec(id);
  if (!match) {
    throw new AppError({
      code: 'PARSE_ERROR',
      message: 'Não foi possível identificar a tradução selecionada.',
      retryable: false,
    });
  }
  return {
    source: match[1] as BibleSource,
    rawId: match[2],
  };
}

function formatCompactVerseNumbers(sortedUnique: readonly number[]): string {
  const ranges: string[] = [];
  let start = sortedUnique[0];
  let end = start;

  for (let i = 1; i < sortedUnique.length; i += 1) {
    const current = sortedUnique[i];
    if (current === end + 1) {
      end = current;
    } else {
      ranges.push(start === end ? `${start}` : `${start}–${end}`);
      start = current;
      end = current;
    }
  }
  ranges.push(start === end ? `${start}` : `${start}–${end}`);
  return ranges.join(', ');
}

export function slicePassage(chapter: Passage, verseNumbers: readonly number[]): Passage {
  const requested = new Set(
    verseNumbers.filter((n) => Number.isInteger(n) && n >= 1),
  );

  const selectedVerses = chapter.verses
    .filter((verse) => requested.has(verse.number))
    .sort((a, b) => a.number - b.number);

  if (selectedVerses.length === 0) {
    throw new AppError({
      code: 'NOT_FOUND',
      message: 'Os versículos selecionados não estão disponíveis neste capítulo.',
      retryable: false,
    });
  }

  const uniqueNumbers: number[] = [];
  for (const verse of selectedVerses) {
    if (uniqueNumbers[uniqueNumbers.length - 1] !== verse.number) {
      uniqueNumbers.push(verse.number);
    }
  }

  return {
    ...chapter,
    verses: selectedVerses,
    scope: { kind: 'verses', numbers: uniqueNumbers },
    referenceLabel: `${chapter.bookName} ${chapter.chapter}:${formatCompactVerseNumbers(uniqueNumbers)}`,
  };
}

export interface ResolvedReference {
  readonly bookId: UsfmBookId;
  readonly chapter: number;
  readonly adjusted: boolean;
  readonly notice?: string;
}

export function resolveValidReference(
  books: readonly BibleBook[],
  desiredBookId: UsfmBookId,
  desiredChapter: number,
): ResolvedReference {
  if (books.length === 0) {
    throw new AppError({
      code: 'UNAVAILABLE',
      message: 'Nenhum livro disponível para a tradução selecionada.',
      retryable: true,
    });
  }

  const match = books.find((book) => book.id === desiredBookId);
  if (!match) {
    const fallback = books[0];
    return {
      bookId: fallback.id,
      chapter: 1,
      adjusted: true,
      notice: `O livro selecionado não está disponível nesta tradução. Abrimos ${fallback.name} 1.`,
    };
  }

  if (!Number.isInteger(desiredChapter) || desiredChapter < 1) {
    return {
      bookId: match.id,
      chapter: 1,
      adjusted: true,
      notice: `Ajustamos para ${match.name} 1.`,
    };
  }
  if (desiredChapter > match.chapters) {
    return {
      bookId: match.id,
      chapter: match.chapters,
      adjusted: true,
      notice: `Esta tradução vai até o capítulo ${match.chapters} de ${match.name}.`,
    };
  }

  return {
    bookId: match.id,
    chapter: desiredChapter,
    adjusted: false,
  };
}

export interface AdjacentChapterTarget {
  readonly bookId: UsfmBookId;
  readonly chapter: number;
}

export function getAdjacentChapter(
  books: readonly BibleBook[],
  currentBookId: UsfmBookId,
  currentChapter: number,
  direction: 'prev' | 'next',
): AdjacentChapterTarget | null {
  if (books.length === 0) {
    return null;
  }

  const bookIndex = books.findIndex((book) => book.id === currentBookId);
  if (bookIndex === -1) {
    return null;
  }

  const currentBook = books[bookIndex];

  if (direction === 'next') {
    if (currentChapter < currentBook.chapters) {
      return { bookId: currentBook.id, chapter: currentChapter + 1 };
    }
    if (bookIndex < books.length - 1) {
      return { bookId: books[bookIndex + 1].id, chapter: 1 };
    }
    return null;
  }

  if (currentChapter > 1) {
    return { bookId: currentBook.id, chapter: currentChapter - 1 };
  }
  if (bookIndex > 0) {
    const previousBook = books[bookIndex - 1];
    return { bookId: previousBook.id, chapter: previousBook.chapters };
  }
  return null;
}
