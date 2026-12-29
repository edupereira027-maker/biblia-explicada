import { getBookById, isUsfmBookId } from '../src/domain/bible/books.js';
import { API_BIBLE_NTLH_RAW_ID } from '../src/domain/bible/helpers.js';
import type {
  BibleBook,
  BibleLanguage,
  TranslationScope,
  UsfmBookId,
  Verse,
} from '../src/domain/bible/types.js';

export const DEFAULT_API_BIBLE_BASE_URL = 'https://rest.api.bible/v1';

const BIBLE_ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;
const LANG_PATTERN = /^[a-z]{2,3}$/;
const POSITIVE_INT_PATTERN = /^[1-9]\d{0,2}$/;

const METADATA_CACHE_CONTROL = 'public, s-maxage=86400, stale-while-revalidate=604800';
const CHAPTER_CACHE_CONTROL = 'public, s-maxage=3600';
const NO_STORE_CACHE_CONTROL = 'no-store';

const ALLOWED_ROUTES = new Set(['translations', 'books', 'chapter']);

const LANGUAGE_MAP: Readonly<Record<string, BibleLanguage>> = {
  por: 'pt',
  pt: 'pt',
  spa: 'es',
  es: 'es',
  eng: 'en',
  en: 'en',
};

const KNOWN_TRANSLATION_METADATA: Readonly<
  Record<
    string,
    {
      readonly shortName: string;
      readonly scope: TranslationScope;
      readonly bookCount: number;
    }
  >
> = {
  [API_BIBLE_NTLH_RAW_ID]: {
    shortName: 'NTLH',
    scope: 'full',
    bookCount: 66,
  },
  'd63894c8d9a7a503-01': {
    shortName: 'BLT',
    scope: 'nt-only',
    bookCount: 27,
  },
  '75a75f8742d7f40f-01': {
    shortName: 'TB',
    scope: 'full',
    bookCount: 66,
  },
  '90799bb5b996fddc-01': {
    shortName: 'TfTP',
    scope: 'nt-only',
    bookCount: 27,
  },
};

const SKIPPED_PARA_STYLE_PATTERN =
  /^(?:s\d*|ms\d*|mr|mt\d*|mte\d*|r|rq|sr|sp|cl|qa|i[a-z0-9]*|d)$/i;

export interface ApiBibleProxyRequest {
  readonly method: string;
  readonly path: string;
  readonly query: Readonly<Record<string, string | readonly string[] | undefined>>;
  readonly headers: Readonly<Record<string, string | readonly string[] | undefined>>;
}

export interface ApiBibleProxyEnv {
  readonly API_BIBLE_KEY?: string;
  readonly API_BIBLE_BASE_URL?: string;
  readonly VERCEL_URL?: string;
  readonly VERCEL_PROJECT_PRODUCTION_URL?: string;
  readonly ALLOWED_ORIGINS?: string;
}

export interface ApiBibleProxyResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
}

export interface ApiBibleTranslationDto {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly language: BibleLanguage;
  readonly scope: TranslationScope;
  readonly bookCount: number;
  readonly copyright: string;
}

interface UpstreamBibleSummary {
  readonly id?: string;
  readonly name?: string;
  readonly nameLocal?: string;
  readonly abbreviation?: string;
  readonly abbreviationLocal?: string;
  readonly copyright?: string;
  readonly language?: {
    readonly id?: string;
  };
}

interface UpstreamBookSummary {
  readonly id?: string;
  readonly name?: string;
  readonly chapters?: ReadonlyArray<{
    readonly number?: string;
  }>;
}

interface UpstreamContentNode {
  readonly name?: string;
  readonly type?: string;
  readonly text?: string;
  readonly attrs?: Readonly<Record<string, unknown>>;
  readonly items?: readonly UpstreamContentNode[];
}

function jsonResponse(
  status: number,
  body: unknown,
  cacheControl: string = NO_STORE_CACHE_CONTROL,
): ApiBibleProxyResponse {
  return {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
    },
    body,
  };
}

function getHeader(
  headers: Readonly<Record<string, string | readonly string[] | undefined>>,
  name: string,
): string | undefined {
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lower) {
      if (Array.isArray(value)) {
        return typeof value[0] === 'string' ? value[0].trim() : undefined;
      }
      return typeof value === 'string' ? value.trim() : undefined;
    }
  }
  return undefined;
}

function normalizeHostEntry(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return new URL(trimmed).host.toLowerCase();
    } catch {
      return null;
    }
  }
  return trimmed.replace(/\/+$/, '').toLowerCase();
}

function isOriginAllowed(
  requestHeaders: Readonly<Record<string, string | readonly string[] | undefined>>,
  env: ApiBibleProxyEnv,
): boolean {
  const originHeader = getHeader(requestHeaders, 'origin');
  const refererHeader = getHeader(requestHeaders, 'referer');
  const candidate = originHeader || refererHeader;

  if (!candidate) {
    return true;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }

  const candidateHost = parsed.host.toLowerCase();
  const allowedHosts = new Set<string>();

  const requestHost =
    getHeader(requestHeaders, 'x-forwarded-host') || getHeader(requestHeaders, 'host');
  if (requestHost) {
    const normalized = normalizeHostEntry(requestHost.split(',')[0] ?? '');
    if (normalized) {
      allowedHosts.add(normalized);
    }
  }

  for (const envHost of [env.VERCEL_URL, env.VERCEL_PROJECT_PRODUCTION_URL]) {
    if (envHost) {
      const normalized = normalizeHostEntry(envHost);
      if (normalized) {
        allowedHosts.add(normalized);
      }
    }
  }

  if (env.ALLOWED_ORIGINS) {
    for (const part of env.ALLOWED_ORIGINS.split(',')) {
      const normalized = normalizeHostEntry(part);
      if (normalized) {
        allowedHosts.add(normalized);
      }
    }
  }

  if (allowedHosts.size > 0) {
    return allowedHosts.has(candidateHost);
  }

  return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
}

function extractRoute(rawPath: string): string | null {
  const clean = rawPath.split('?')[0] ?? '';
  if (clean.includes('..') || clean.includes('\\')) {
    return null;
  }
  const stripped = clean
    .replace(/^\/+/, '')
    .replace(/^api\/bible\//, '')
    .replace(/\/+$/, '');

  if (!stripped || stripped.includes('/') || !ALLOWED_ROUTES.has(stripped)) {
    return null;
  }
  return stripped;
}

function getStrictSingleQueryParams(
  query: Readonly<Record<string, string | readonly string[] | undefined>>,
  allowedKeys: ReadonlySet<string>,
): Record<string, string> | null {
  const result: Record<string, string> = {};

  for (const [key, rawValue] of Object.entries(query)) {
    if (!allowedKeys.has(key)) {
      return null;
    }
    if (rawValue === undefined) {
      continue;
    }
    if (typeof rawValue !== 'string') {
      return null;
    }
    result[key] = rawValue;
  }

  return result;
}

function parseLeadingVerseNumber(value: unknown): number | null {
  if (typeof value !== 'string') {
    return null;
  }
  const match = /^(\d+)/.exec(value.trim());
  if (!match) {
    return null;
  }
  const num = Number(match[1]);
  return Number.isInteger(num) && num >= 1 ? num : null;
}

function parseVerseNumberFromSidOrVerseId(value: unknown): number | null {
  if (typeof value !== 'string') {
    return null;
  }
  // Examples: "JHN 3:16", "JHN 3:1-2", "JHN.3.16", "PSA.119.1-PSA.119.2"
  const colonMatch = /:(\d+)/.exec(value);
  if (colonMatch) {
    const num = Number(colonMatch[1]);
    return Number.isInteger(num) && num >= 1 ? num : null;
  }
  const dotMatch = /^[A-Z0-9]{3}\.\d+\.(\d+)/.exec(value.trim());
  if (dotMatch) {
    const num = Number(dotMatch[1]);
    return Number.isInteger(num) && num >= 1 ? num : null;
  }
  return null;
}

function isPureVerseNumeralText(text: string): boolean {
  return /^\d+(?:\s*[-–]\s*\d+)?$/.test(text.trim());
}

export function parseApiBibleChapterContent(content: unknown): Verse[] {
  if (typeof content === 'string') {
    return parsePlainTextChapterContent(content);
  }

  if (!Array.isArray(content)) {
    return [];
  }

  const verseChunks = new Map<number, string[]>();
  let currentVerse: number | null = null;

  const appendText = (verseNumber: number, text: string) => {
    if (!text) {
      return;
    }
    const existing = verseChunks.get(verseNumber);
    if (existing) {
      existing.push(text);
    } else {
      verseChunks.set(verseNumber, [text]);
    }
  };

  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') {
      return;
    }
    const candidate = node as UpstreamContentNode;

    if (candidate.type === 'tag') {
      const tagName = (candidate.name ?? '').toLowerCase();
      if (tagName === 'note' || tagName === 'figure' || tagName === 'sidebar') {
        return;
      }

      const style = typeof candidate.attrs?.style === 'string' ? candidate.attrs.style : '';
      if (tagName === 'para') {
        if (style && SKIPPED_PARA_STYLE_PATTERN.test(style)) {
          return;
        }
        if (currentVerse !== null) {
          appendText(currentVerse, ' ');
        }
      }

      if (tagName === 'verse') {
        const parsedVerse =
          parseLeadingVerseNumber(candidate.attrs?.number) ??
          parseVerseNumberFromSidOrVerseId(candidate.attrs?.sid);
        if (parsedVerse !== null) {
          currentVerse = parsedVerse;
        }
        // Only recurse if children contain real text beyond the verse number itself.
        if (Array.isArray(candidate.items)) {
          for (const child of candidate.items) {
            if (
              child?.type === 'text' &&
              typeof child.text === 'string' &&
              isPureVerseNumeralText(child.text)
            ) {
              continue;
            }
            visit(child);
          }
        }
        return;
      }

      if (Array.isArray(candidate.items)) {
        for (const child of candidate.items) {
          visit(child);
        }
      }
      return;
    }

    if (candidate.type === 'text' && typeof candidate.text === 'string') {
      const verseFromAttr =
        parseVerseNumberFromSidOrVerseId(candidate.attrs?.verseId) ??
        parseVerseNumberFromSidOrVerseId(candidate.attrs?.sid);
      const targetVerse = verseFromAttr ?? currentVerse;
      if (targetVerse !== null) {
        currentVerse = targetVerse;
        appendText(targetVerse, candidate.text);
      }
    }
  };

  for (const rootNode of content) {
    visit(rootNode);
  }

  return Array.from(verseChunks.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([number, parts]) => ({
      number,
      text: parts.join('').replace(/\s+/g, ' ').trim(),
    }))
    .filter((verse) => verse.text.length > 0);
}

function parsePlainTextChapterContent(raw: string): Verse[] {
  const withoutTags = raw.replace(/<[^>]+>/g, ' ');
  const markerPattern = /\[(\d+)(?:\s*[-–]\s*\d+)?\]\s*/g;
  const matches = Array.from(withoutTags.matchAll(markerPattern));
  if (matches.length === 0) {
    return [];
  }

  const verseChunks = new Map<number, string[]>();
  for (let i = 0; i < matches.length; i += 1) {
    const match = matches[i];
    const verseNumber = Number(match[1]);
    if (!Number.isInteger(verseNumber) || verseNumber < 1) {
      continue;
    }
    const startIndex = (match.index ?? 0) + match[0].length;
    const endIndex = i + 1 < matches.length ? (matches[i + 1].index ?? withoutTags.length) : withoutTags.length;
    const segment = withoutTags.slice(startIndex, endIndex).replace(/\s+/g, ' ').trim();
    if (!segment) {
      continue;
    }
    const existing = verseChunks.get(verseNumber);
    if (existing) {
      existing.push(segment);
    } else {
      verseChunks.set(verseNumber, [segment]);
    }
  }

  return Array.from(verseChunks.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([number, parts]) => ({
      number,
      text: parts.join(' ').replace(/\s+/g, ' ').trim(),
    }))
    .filter((verse) => verse.text.length > 0);
}

function mapUpstreamFailure(status: number): ApiBibleProxyResponse {
  if (status === 404) {
    return jsonResponse(404, { error: 'Recurso não encontrado na API.Bible.' });
  }
  if (status === 429) {
    return jsonResponse(429, { error: 'Limite de requisições da API.Bible atingido.' });
  }
  return jsonResponse(502, { error: 'A fonte API.Bible está temporariamente indisponível.' });
}

async function fetchUpstreamJson(
  url: string,
  apiKey: string,
  fetchImpl: typeof fetch,
): Promise<{ ok: true; data: unknown } | { ok: false; response: ApiBibleProxyResponse }> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: {
        'api-key': apiKey,
        Accept: 'application/json',
      },
    });
  } catch {
    return {
      ok: false,
      response: jsonResponse(503, { error: 'Não foi possível conectar à API.Bible.' }),
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      response: mapUpstreamFailure(response.status),
    };
  }

  try {
    const data = (await response.json()) as unknown;
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: jsonResponse(502, { error: 'Resposta inválida da API.Bible.' }),
    };
  }
}

function normalizeTranslations(payload: unknown): ApiBibleTranslationDto[] {
  const entries = (payload as { data?: unknown } | null)?.data;
  if (!Array.isArray(entries)) {
    return [];
  }

  const normalized: ApiBibleTranslationDto[] = [];
  for (const raw of entries) {
    if (!raw || typeof raw !== 'object') {
      continue;
    }
    const item = raw as UpstreamBibleSummary;
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!id || !BIBLE_ID_PATTERN.test(id)) {
      continue;
    }
    const langCode = (item.language?.id ?? '').toLowerCase();
    const language = LANGUAGE_MAP[langCode];
    if (!language) {
      continue;
    }

    const known = KNOWN_TRANSLATION_METADATA[id];
    const name =
      (typeof item.nameLocal === 'string' && item.nameLocal.trim()) ||
      (typeof item.name === 'string' && item.name.trim()) ||
      known?.shortName ||
      id;
    const shortName =
      known?.shortName ||
      (typeof item.abbreviationLocal === 'string' && item.abbreviationLocal.trim()) ||
      (typeof item.abbreviation === 'string' && item.abbreviation.trim()) ||
      name;
    const copyright = typeof item.copyright === 'string' ? item.copyright.trim() : '';

    normalized.push({
      id,
      name,
      shortName,
      language,
      scope: known?.scope ?? 'full',
      bookCount: known?.bookCount ?? 66,
      copyright,
    });
  }

  normalized.sort((a, b) => {
    if (a.id === API_BIBLE_NTLH_RAW_ID && b.id !== API_BIBLE_NTLH_RAW_ID) {
      return -1;
    }
    if (b.id === API_BIBLE_NTLH_RAW_ID && a.id !== API_BIBLE_NTLH_RAW_ID) {
      return 1;
    }
    return 0;
  });

  return normalized;
}

function normalizeBooks(payload: unknown): BibleBook[] {
  const entries = (payload as { data?: unknown } | null)?.data;
  if (!Array.isArray(entries)) {
    return [];
  }

  const books: BibleBook[] = [];
  const seen = new Set<UsfmBookId>();

  for (const raw of entries) {
    if (!raw || typeof raw !== 'object') {
      continue;
    }
    const item = raw as UpstreamBookSummary;
    const rawId = typeof item.id === 'string' ? item.id.trim().toUpperCase() : '';
    if (!isUsfmBookId(rawId) || seen.has(rawId)) {
      continue;
    }
    const canonical = getBookById(rawId);
    if (!canonical) {
      continue;
    }

    let chapterCount = canonical.chapters;
    if (Array.isArray(item.chapters) && item.chapters.length > 0) {
      const numericChapters = item.chapters
        .map((ch) => (typeof ch?.number === 'string' ? ch.number.trim() : ''))
        .filter((num) => POSITIVE_INT_PATTERN.test(num))
        .map((num) => Number(num));
      if (numericChapters.length > 0) {
        chapterCount = Math.max(...numericChapters);
      }
    }

    seen.add(rawId);
    books.push({
      id: canonical.id,
      name: canonical.name,
      testament: canonical.testament,
      canon: canonical.canon,
      chapters: chapterCount,
    });
  }

  return books;
}

export async function handleApiBibleRequest(
  request: ApiBibleProxyRequest,
  env: ApiBibleProxyEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<ApiBibleProxyResponse> {
  if (request.method.toUpperCase() !== 'GET') {
    return jsonResponse(405, { error: 'Método não permitido.' });
  }

  if (!isOriginAllowed(request.headers, env)) {
    return jsonResponse(403, { error: 'Origem não permitida.' });
  }

  const route = extractRoute(request.path);
  if (!route) {
    return jsonResponse(400, { error: 'Rota inválida.' });
  }

  const apiKey = env.API_BIBLE_KEY?.trim() ?? '';
  const baseUrl = (env.API_BIBLE_BASE_URL?.trim() || DEFAULT_API_BIBLE_BASE_URL).replace(
    /\/+$/,
    '',
  );

  if (route === 'translations') {
    const params = getStrictSingleQueryParams(request.query, new Set(['lang']));
    if (!params) {
      return jsonResponse(400, { error: 'Parâmetros inválidos.' });
    }

    const rawLang = params.lang?.trim().toLowerCase();
    if (rawLang && !LANG_PATTERN.test(rawLang)) {
      return jsonResponse(400, { error: 'Idioma inválido.' });
    }

    if (!apiKey) {
      return jsonResponse(200, { configured: false, translations: [] }, NO_STORE_CACHE_CONTROL);
    }

    const upstreamUrl = rawLang
      ? `${baseUrl}/bibles?language=${encodeURIComponent(rawLang)}&include-full-details=true`
      : `${baseUrl}/bibles?include-full-details=true`;
    const upstream = await fetchUpstreamJson(upstreamUrl, apiKey, fetchImpl);
    if (!upstream.ok) {
      return upstream.response;
    }

    const translations = normalizeTranslations(upstream.data);
    return jsonResponse(
      200,
      { configured: true, translations },
      METADATA_CACHE_CONTROL,
    );
  }

  if (route === 'books') {
    const params = getStrictSingleQueryParams(request.query, new Set(['bibleId']));
    if (!params || !params.bibleId || !BIBLE_ID_PATTERN.test(params.bibleId)) {
      return jsonResponse(400, { error: 'Parâmetro bibleId inválido.' });
    }

    if (!apiKey) {
      return jsonResponse(503, { error: 'API.Bible não configurada no servidor.' });
    }

    const upstreamUrl = `${baseUrl}/bibles/${encodeURIComponent(params.bibleId)}/books?include-chapters=true`;
    const upstream = await fetchUpstreamJson(upstreamUrl, apiKey, fetchImpl);
    if (!upstream.ok) {
      return upstream.response;
    }

    const books = normalizeBooks(upstream.data);
    return jsonResponse(200, { books }, METADATA_CACHE_CONTROL);
  }

  // route === 'chapter'
  const params = getStrictSingleQueryParams(
    request.query,
    new Set(['bibleId', 'bookId', 'chapter']),
  );
  if (
    !params ||
    !params.bibleId ||
    !BIBLE_ID_PATTERN.test(params.bibleId) ||
    !params.bookId ||
    !isUsfmBookId(params.bookId) ||
    !params.chapter ||
    !POSITIVE_INT_PATTERN.test(params.chapter)
  ) {
    return jsonResponse(400, { error: 'Parâmetros de capítulo inválidos.' });
  }

  const chapterNumber = Number(params.chapter);
  if (!Number.isInteger(chapterNumber) || chapterNumber < 1 || chapterNumber > 150) {
    return jsonResponse(400, { error: 'Número de capítulo fora do intervalo permitido (1–150).' });
  }

  if (!apiKey) {
    return jsonResponse(503, { error: 'API.Bible não configurada no servidor.' });
  }

  const chapterId = `${params.bookId}.${chapterNumber}`;
  const upstreamUrl =
    `${baseUrl}/bibles/${encodeURIComponent(params.bibleId)}/chapters/${encodeURIComponent(chapterId)}` +
    '?content-type=json&include-notes=false&include-titles=false&include-chapter-numbers=false&include-verse-numbers=true&include-verse-spans=true';

  const upstream = await fetchUpstreamJson(upstreamUrl, apiKey, fetchImpl);
  if (!upstream.ok) {
    return upstream.response;
  }

  const chapterData = (upstream.data as { data?: { content?: unknown; copyright?: unknown } } | null)
    ?.data;
  const verses = parseApiBibleChapterContent(chapterData?.content);
  const copyright = typeof chapterData?.copyright === 'string' ? chapterData.copyright.trim() : '';

  if (verses.length === 0) {
    return jsonResponse(502, { error: 'Capítulo sem versículos legíveis retornado pela API.Bible.' });
  }

  return jsonResponse(200, { verses, copyright }, CHAPTER_CACHE_CONTROL);
}
